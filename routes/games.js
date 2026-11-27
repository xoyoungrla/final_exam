const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { extractYoutubeId } = require('../utils/youtube');

async function resolveTagIds(conn, rawTags) {
  if (!rawTags || typeof rawTags !== 'string') return [];
  const names = [...new Set(
    rawTags
      .split(',')
      .map(t => t.trim().replace(/^#/, ''))
      .filter(Boolean)
  )];

  const tagIds = [];
  for (const name of names) {
    await conn.query(
      'INSERT INTO tags (name) VALUES (?) ON DUPLICATE KEY UPDATE name = VALUES(name)',
      [name]
    );
    const [rows] = await conn.query('SELECT id FROM tags WHERE name = ?', [name]);
    if (rows.length > 0) {
      tagIds.push(rows[0].id);
    }
  }
  return tagIds;
}

router.get('/', async (req, res, next) => {
  try {
    const q = (req.query.q || '').trim();
    const players = req.query.players ? Number(req.query.players) : null;
    const categoryId = req.query.category ? Number(req.query.category) : null;

    const [categories] = await pool.query('SELECT id, name FROM categories ORDER BY id ASC');

    let sql = `
      SELECT
        g.id,
        g.title,
        g.summary,
        g.min_players,
        g.max_players,
        g.play_time,
        c.id AS category_id,
        c.name AS category_name,
        GROUP_CONCAT(DISTINCT t.name ORDER BY t.name SEPARATOR ', ') AS tags_text
      FROM games g
      JOIN categories c ON g.category_id = c.id
      LEFT JOIN game_tags gt ON g.id = gt.game_id
      LEFT JOIN tags t ON gt.tag_id = t.id
      WHERE 1=1
    `;
    const params = [];

    if (q) {
      sql += ' AND (g.title LIKE ? OR g.summary LIKE ? OR t.name LIKE ?)';
      const like = `%${q}%`;
      params.push(like, like, like);
    }

    if (players && players > 0) {
      sql += ' AND g.min_players <= ? AND g.max_players >= ?';
      params.push(players, players);
    }

    if (categoryId && categoryId > 0) {
      sql += ' AND g.category_id = ?';
      params.push(categoryId);
    }

    sql += ' GROUP BY g.id ORDER BY g.created_at DESC, g.id DESC';

    const [games] = await pool.query(sql, params);

    res.render('index', {
      title: '보드게임 룰북 아카이브',
      games,
      categories,
      filters: {
        q,
        players: players || '',
        category: categoryId || ''
      }
    });
  } catch (err) {
    next(err);
  }
});

router.get('/games/new', async (req, res, next) => {
  try {
    const [categories] = await pool.query('SELECT id, name FROM categories ORDER BY id ASC');
    res.render('game_form', {
      title: '새 보드게임 등록',
      mode: 'create',
      categories,
      game: {
        title: '',
        category_id: categories[0] ? categories[0].id : '',
        summary: '',
        min_players: 2,
        max_players: 4,
        play_time: 30,
        rule_text: '',
        youtube_url: '',
        tags_text: ''
      },
      error: null
    });
  } catch (err) {
    next(err);
  }
});

router.post('/games', async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const {
      title,
      category_id,
      summary,
      min_players,
      max_players,
      play_time,
      rule_text,
      youtube_url,
      tags_text
    } = req.body;

    const minP = Number(min_players);
    const maxP = Number(max_players);
    const pTime = Number(play_time) || 30;

    if (!title || !summary || !rule_text || !minP || !maxP || minP > maxP) {
      const [categories] = await conn.query('SELECT id, name FROM categories ORDER BY id ASC');
      return res.status(400).render('game_form', {
        title: '새 보드게임 등록',
        mode: 'create',
        categories,
        game: { ...req.body, min_players: minP, max_players: maxP, play_time: pTime },
        error: '필수 항목을 입력하고, 최소 인원이 최대 인원보다 크지 않게 설정해 주세요.'
      });
    }

    await conn.beginTransaction();

    const [result] = await conn.query(
      `INSERT INTO games
        (category_id, title, summary, min_players, max_players, play_time, rule_text, youtube_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(category_id),
        title.trim(),
        summary.trim(),
        minP,
        maxP,
        pTime,
        rule_text.trim(),
        youtube_url ? youtube_url.trim() : null
      ]
    );

    const gameId = result.insertId;
    const tagIds = await resolveTagIds(conn, tags_text);

    for (const tagId of tagIds) {
      await conn.query(
        'INSERT IGNORE INTO game_tags (game_id, tag_id) VALUES (?, ?)',
        [gameId, tagId]
      );
    }

    await conn.commit();
    res.redirect(`/games/${gameId}`);
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

router.get('/games/:id', async (req, res, next) => {
  try {
    const gameId = Number(req.params.id);
    const [rows] = await pool.query(
      `SELECT
        g.*,
        c.name AS category_name,
        GROUP_CONCAT(t.name ORDER BY t.name SEPARATOR ', ') AS tags_text
       FROM games g
       JOIN categories c ON g.category_id = c.id
       LEFT JOIN game_tags gt ON g.id = gt.game_id
       LEFT JOIN tags t ON gt.tag_id = t.id
       WHERE g.id = ?
       GROUP BY g.id`,
      [gameId]
    );

    if (rows.length === 0) {
      return res.status(404).render('error', {
        title: '게임을 찾을 수 없습니다',
        message: '요청하신 보드게임 룰북이 존재하지 않습니다.'
      });
    }

    const game = rows[0];
    const youtubeId = extractYoutubeId(game.youtube_url);
    const tagList = game.tags_text
      ? game.tags_text.split(',').map(s => s.trim()).filter(Boolean)
      : [];

    res.render('game_detail', {
      title: `${game.title} - 룰북`,
      game,
      youtubeId,
      tagList
    });
  } catch (err) {
    next(err);
  }
});

router.get('/games/:id/edit', async (req, res, next) => {
  try {
    const gameId = Number(req.params.id);
    const [categories] = await pool.query('SELECT id, name FROM categories ORDER BY id ASC');
    const [rows] = await pool.query(
      `SELECT
        g.*,
        GROUP_CONCAT(t.name ORDER BY t.name SEPARATOR ', ') AS tags_text
       FROM games g
       LEFT JOIN game_tags gt ON g.id = gt.game_id
       LEFT JOIN tags t ON gt.tag_id = t.id
       WHERE g.id = ?
       GROUP BY g.id`,
      [gameId]
    );

    if (rows.length === 0) {
      return res.status(404).render('error', {
        title: '게임을 찾을 수 없습니다',
        message: '수정할 보드게임이 존재하지 않습니다.'
      });
    }

    res.render('game_form', {
      title: `${rows[0].title} 수정`,
      mode: 'edit',
      categories,
      game: rows[0],
      error: null
    });
  } catch (err) {
    next(err);
  }
});

router.post('/games/:id/edit', async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const gameId = Number(req.params.id);
    const {
      title,
      category_id,
      summary,
      min_players,
      max_players,
      play_time,
      rule_text,
      youtube_url,
      tags_text
    } = req.body;

    const minP = Number(min_players);
    const maxP = Number(max_players);
    const pTime = Number(play_time) || 30;

    await conn.beginTransaction();

    await conn.query(
      `UPDATE games
       SET category_id = ?, title = ?, summary = ?, min_players = ?, max_players = ?,
           play_time = ?, rule_text = ?, youtube_url = ?
       WHERE id = ?`,
      [
        Number(category_id),
        title.trim(),
        summary.trim(),
        minP,
        maxP,
        pTime,
        rule_text.trim(),
        youtube_url ? youtube_url.trim() : null,
        gameId
      ]
    );

    await conn.query('DELETE FROM game_tags WHERE game_id = ?', [gameId]);
    const tagIds = await resolveTagIds(conn, tags_text);
    for (const tagId of tagIds) {
      await conn.query(
        'INSERT IGNORE INTO game_tags (game_id, tag_id) VALUES (?, ?)',
        [gameId, tagId]
      );
    }

    await conn.commit();
    res.redirect(`/games/${gameId}`);
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

router.post('/games/:id/delete', async (req, res, next) => {
  try {
    const gameId = Number(req.params.id);
    await pool.query('DELETE FROM games WHERE id = ?', [gameId]);
    res.redirect('/');
  } catch (err) {
    next(err);
  }
});

module.exports = router;

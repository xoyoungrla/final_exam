CREATE DATABASE IF NOT EXISTS boardgame_rulebook
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;
USE boardgame_rulebook;
CREATE TABLE IF NOT EXISTS categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS games (
  id INT AUTO_INCREMENT PRIMARY KEY,
  category_id INT NOT NULL,
  title VARCHAR(100) NOT NULL,
  summary VARCHAR(255) NOT NULL,
  min_players INT NOT NULL,
  max_players INT NOT NULL,
  play_time INT DEFAULT 30,
  rule_text TEXT NOT NULL,
  youtube_url VARCHAR(255) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_games_category
    FOREIGN KEY (category_id) REFERENCES categories(id)
    ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS tags (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(30) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS game_tags (
  game_id INT NOT NULL,
  tag_id INT NOT NULL,
  PRIMARY KEY (game_id, tag_id),
  CONSTRAINT fk_gametags_game
    FOREIGN KEY (game_id) REFERENCES games(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_gametags_tag
    FOREIGN KEY (tag_id) REFERENCES tags(id)
    ON DELETE CASCADE
);

INSERT IGNORE INTO categories (name) VALUES
  ('블러핑/추리'),
  ('전략/경제'),
  ('파티/스피드'),
  ('협력');

INSERT IGNORE INTO tags (name) VALUES
  ('입문추천'),
  ('심리전'),
  ('휴대성좋음'),
  ('소수정예'),
  ('다인플추천');

INSERT INTO games (category_id, title, summary, min_players, max_players, play_time, rule_text, youtube_url)
SELECT
  c.id,
  '쿠 (Coup)',
  '역할 카드를 속이며 코인을 모아 상대의 영향력을 제거하는 빠른 심리전 카드게임',
  2,
  6,
  15,
  '1. 각자 코인 2개와 역할 카드 2장을 비공개로 받습니다.\n2. 자기 차례에 기본 행동(소득, 원조, 쿠) 또는 역할 행동(공작, 암살자, 대사, 사령관, 백작부인)을 선언합니다.\n3. 다른 플레이어는 거짓말이 의심되면 ''도전''을 선언할 수 있고, 실패한 쪽이 카드 1장을 뒤집습니다.\n4. 코인이 10개 이상이면 반드시 ''쿠''를 실행해야 하며, 마지막으로 카드가 남은 1명이 승리합니다.',
  'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
FROM categories c
WHERE c.name = '블러핑/추리'
  AND NOT EXISTS (SELECT 1 FROM games WHERE title = '쿠 (Coup)');

INSERT INTO games (category_id, title, summary, min_players, max_players, play_time, rule_text, youtube_url)
SELECT
  c.id,
  '스플렌더 (Splendor)',
  '보석 토큰을 모아 발전 카드를 구매하고 귀족의 방문을 이끌어 15점을 먼저 달성하는 전략 게임',
  2,
  4,
  30,
  '1. 자기 차례에 보석 토큰 가져오기, 발전 카드 1장 예약(황금 1개), 발전 카드 1장 구매 중 하나를 선택합니다.\n2. 구매한 발전 카드는 영구적인 보너스 보석 역할을 하여 다음 카드 구매 비용을 줄여줍니다.\n3. 카드의 위신 점수 합이 15점 이상이 되면 해당 라운드 종료 후 가장 높은 점수를 가진 플레이어가 승리합니다.',
  'https://www.youtube.com/watch?v=BiDzfW0_7uI'
FROM categories c
WHERE c.name = '전략/경제'
  AND NOT EXISTS (SELECT 1 FROM games WHERE title = '스플렌더 (Splendor)');

INSERT INTO games (category_id, title, summary, min_players, max_players, play_time, rule_text, youtube_url)
SELECT
  c.id,
  '카멜레온 (The Chameleon)',
  '단 하나의 키워드로 카멜레온이 누구인지 추리하고, 카멜레온은 정체를 숨기는 소셜 추리 게임',
  3,
  8,
  15,
  '1. 비밀 단어가 적힌 카드와 카멜레온 카드가 배분됩니다.\n2. 플레이어들은 비밀 단어와 연관된 단어를 한 단어씩 말합니다.\n3. 토론 후 투표를 통해 의심되는 1명을 지목합니다.\n4. 카멜레온이 지목되면 비밀 단어를 맞혀 역전할 기회가 주어지며, 맞추지 못하면 시민 팀이 승리합니다.',
  'https://www.youtube.com/watch?v=9bZkp7q19f0'
FROM categories c
WHERE c.name = '블러핑/추리'
  AND NOT EXISTS (SELECT 1 FROM games WHERE title = '카멜레온 (The Chameleon)');

INSERT IGNORE INTO game_tags (game_id, tag_id)
SELECT g.id, t.id
FROM games g
JOIN tags t ON t.name IN ('심리전', '휴대성좋음')
WHERE g.title = '쿠 (Coup)';

INSERT IGNORE INTO game_tags (game_id, tag_id)
SELECT g.id, t.id
FROM games g
JOIN tags t ON t.name IN ('입문추천', '소수정예')
WHERE g.title = '스플렌더 (Splendor)';

INSERT IGNORE INTO game_tags (game_id, tag_id)
SELECT g.id, t.id
FROM games g
JOIN tags t ON t.name IN ('입문추천', '다인플추천')
WHERE g.title = '카멜레온 (The Chameleon)';

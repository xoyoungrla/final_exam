const express = require('express');
const path = require('path');
require('dotenv').config();

const gamesRouter = require('./routes/games');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/', gamesRouter);

app.use((req, res) => {
  res.status(404).render('error', {
    title: '페이지를 찾을 수 없습니다',
    message: '존재하지 않는 경로입니다.'
  });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).render('error', {
    title: '서버 오류',
    message: '요청을 처리하는 중 오류가 발생했습니다.'
  });
});

app.listen(PORT, () => {
  console.log(`Boardgame Rulebook server running on http://localhost:${PORT}`);
});

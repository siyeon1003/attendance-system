const express = require('express');
const session = require('express-session');
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const app = express();
const dbFile = 'database.db';
const dbExists = fs.existsSync(dbFile);
const db = new Database(dbFile);

if (!dbExists) {
  const initSql = fs.readFileSync('init.sql', 'utf8');
  db.exec(initSql);
  console.log('DB 초기화 완료');
}

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(session({
  secret: 'my-secret-key',
  resave: false,
  saveUninitialized: false
}));

app.use(express.static(path.join(__dirname, 'public')));

function calculateWorkMinutes(startTime, endTime, breakMinutes) {
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);

  const start = sh * 60 + sm;
  const end = eh * 60 + em;

  let total = end - start - Number(breakMinutes || 0);
  if (total < 0) total = 0;

  return total;
}

app.get('/', (req, res) => {
  res.redirect('/login.html');
});

app.post('/api/login', (req, res) => {
  try {
    const { username, password } = req.body;

    const user = db.prepare(`
      SELECT id, username, name, role
      FROM users
      WHERE username = ? AND password = ?
    `).get(username, password);

    if (!user) {
      return res.status(401).json({ message: '아이디 또는 비밀번호가 틀렸습니다.' });
    }

    req.session.user = user;
    res.json({ message: '로그인 성공', user });
  } catch (error) {
    console.error('로그인 오류:', error);
    res.status(500).json({ message: '서버 오류가 발생했습니다.' });
  }
});

app.post('/api/logout', (req, res) => {
  req.session.destroy(() => {
    res.json({ message: '로그아웃 완료' });
  });
});

app.get('/api/me', (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ message: '로그인 필요' });
  }
  res.json(req.session.user);
});

app.get('/api/users', (req, res) => {
  try {
    const users = db.prepare(`
      SELECT id, name
      FROM users
      WHERE role = 'staff'
      ORDER BY id
    `).all();

    res.json(users);
  } catch (error) {
    console.error('직원 목록 조회 오류:', error);
    res.status(500).json({ message: '직원 목록을 불러오지 못했습니다.' });
  }
});

app.post('/api/work-logs', (req, res) => {
  try {
    const { user_id, work_date, start_time, end_time, break_minutes, note } = req.body;

    if (!user_id || !work_date || !start_time || !end_time) {
      return res.status(400).json({ message: '필수값을 모두 입력해주세요.' });
    }

    const total_minutes = calculateWorkMinutes(start_time, end_time, break_minutes);

    db.prepare(`
      INSERT INTO work_logs (user_id, work_date, start_time, end_time, break_minutes, total_minutes, note)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      user_id,
      work_date,
      start_time,
      end_time,
      Number(break_minutes || 0),
      total_minutes,
      note || ''
    );

    res.json({
      message: '근무기록이 저장되었습니다.',
      total_minutes
    });
  } catch (error) {
    console.error('근무기록 저장 오류:', error);
    res.status(500).json({ message: '근무기록 저장에 실패했습니다.' });
  }
});
app.get('/api/work-logs/summary', (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    if (!startDate || !endDate) {
      return res.status(400).json({ message: '시작일과 종료일을 입력해주세요.' });
    }

    const rows = db.prepare(`
      SELECT 
        u.name,
        COUNT(w.id) AS work_days,
        COALESCE(SUM(w.total_minutes), 0) AS total_minutes
      FROM users u
      LEFT JOIN work_logs w
        ON u.id = w.user_id
        AND w.work_date BETWEEN ? AND ?
      WHERE u.role = 'staff'
      GROUP BY u.id, u.name
      ORDER BY u.id
    `).all(startDate, endDate);

    res.json(rows);
  } catch (error) {
    console.error('근무시간 조회 오류:', error);
    res.status(500).json({ message: '조회에 실패했습니다.' });
  }
});

app.get('/api/my-work-logs', (req, res) => {
  try {
    if (!req.session.user) {
      return res.status(401).json({ message: '로그인이 필요합니다.' });
    }

    const { startDate, endDate } = req.query;

    if (!startDate || !endDate) {
      return res.status(400).json({ message: '시작일과 종료일을 입력해주세요.' });
    }

    const userId = req.session.user.id;

    const logs = db.prepare(`
      SELECT
        work_date,
        start_time,
        end_time,
        break_minutes,
        total_minutes,
        note
      FROM work_logs
      WHERE user_id = ?
        AND work_date BETWEEN ? AND ?
      ORDER BY work_date ASC
    `).all(userId, startDate, endDate);

    const total_minutes = logs.reduce((sum, row) => sum + row.total_minutes, 0);

    res.json({
      logs,
      total_minutes
    });
  } catch (error) {
    console.error('내 근무기록 조회 오류:', error);
    res.status(500).json({ message: '내 근무기록 조회에 실패했습니다.' });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, '0.0.0.0', () => {
  console.log(`서버 실행 중: http://0.0.0.0:${PORT}`);
});

DROP TABLE IF EXISTS work_logs;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('manager', 'staff'))
);

CREATE TABLE work_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    work_date TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    break_minutes INTEGER DEFAULT 0,
    total_minutes INTEGER NOT NULL,
    note TEXT,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

INSERT INTO users (username, password, name, role) VALUES
('manager1', '1234', '매니저언니', 'manager'),
('staff1', '1111', '알바1', 'staff'),
('staff2', '2222', '알바2', 'staff'),
('staff3', '3333', '알바3', 'staff');
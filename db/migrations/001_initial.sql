CREATE TABLE users (
  id TEXT PRIMARY KEY, role TEXT NOT NULL CHECK(role IN ('admin','student')),
  name TEXT NOT NULL, student_code TEXT UNIQUE, reader_code TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL COLLATE NOCASE UNIQUE, phone TEXT NOT NULL,
  password_hash TEXT NOT NULL, birth_date TEXT NOT NULL DEFAULT '', address TEXT NOT NULL DEFAULT '',
  avatar TEXT NOT NULL DEFAULT '/assets/avatar.svg', active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  created_at TEXT NOT NULL
);
CREATE TABLE auth_sessions (
  token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires_at TEXT NOT NULL
);
CREATE INDEX auth_sessions_user ON auth_sessions(user_id);
CREATE TABLE classes (id TEXT PRIMARY KEY, code TEXT NOT NULL COLLATE NOCASE UNIQUE, name TEXT NOT NULL);
CREATE TABLE enrollments (
  class_id TEXT NOT NULL REFERENCES classes(id), user_id TEXT NOT NULL REFERENCES users(id),
  PRIMARY KEY(class_id,user_id)
);
CREATE TABLE course_sessions (
  id TEXT PRIMARY KEY, class_id TEXT NOT NULL REFERENCES classes(id), label TEXT NOT NULL,
  date TEXT NOT NULL, starts_at TEXT NOT NULL, ends_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'planned' CHECK(status IN ('planned','open','closed')),
  opened_at TEXT, closed_at TEXT
);
CREATE INDEX course_sessions_class ON course_sessions(class_id,date);
CREATE TABLE session_roster (
  session_id TEXT NOT NULL REFERENCES course_sessions(id), user_id TEXT NOT NULL REFERENCES users(id),
  PRIMARY KEY(session_id,user_id)
);
CREATE TABLE attendance (
  session_id TEXT NOT NULL, user_id TEXT NOT NULL,
  present INTEGER NOT NULL CHECK(present IN (0,1)), marked_at TEXT,
  source TEXT NOT NULL CHECK(source IN ('student','admin','seed')),
  PRIMARY KEY(session_id,user_id),
  FOREIGN KEY(session_id,user_id) REFERENCES session_roster(session_id,user_id)
);
CREATE TABLE attendance_audit (
  id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES course_sessions(id),
  user_id TEXT NOT NULL REFERENCES users(id), actor_id TEXT NOT NULL REFERENCES users(id),
  old_status INTEGER NOT NULL, new_status INTEGER NOT NULL, changed_at TEXT NOT NULL
);
CREATE TABLE books (
  id TEXT PRIMARY KEY, code TEXT NOT NULL COLLATE NOCASE UNIQUE, title TEXT NOT NULL,
  author TEXT NOT NULL, publisher TEXT NOT NULL, category TEXT NOT NULL,
  cover TEXT NOT NULL DEFAULT '/assets/fallback-cover.svg', description TEXT NOT NULL DEFAULT ''
);
CREATE TABLE book_copies (
  id TEXT PRIMARY KEY, book_id TEXT NOT NULL REFERENCES books(id), code TEXT NOT NULL UNIQUE,
  retired INTEGER NOT NULL DEFAULT 0 CHECK(retired IN (0,1))
);
CREATE INDEX book_copies_book ON book_copies(book_id);
CREATE TABLE loans (
  id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, user_id TEXT NOT NULL REFERENCES users(id),
  copy_id TEXT NOT NULL REFERENCES book_copies(id), borrowed_on TEXT NOT NULL,
  due_on TEXT NOT NULL, returned_on TEXT,
  CHECK(due_on >= borrowed_on), CHECK(returned_on IS NULL OR returned_on >= borrowed_on)
);
CREATE UNIQUE INDEX one_active_loan_per_copy ON loans(copy_id) WHERE returned_on IS NULL;
CREATE INDEX loans_user ON loans(user_id,returned_on);
CREATE TABLE renewal_requests (
  id TEXT PRIMARY KEY, loan_id TEXT NOT NULL REFERENCES loans(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
  created_at TEXT NOT NULL, decided_at TEXT, decided_by TEXT REFERENCES users(id),
  new_due_on TEXT, note TEXT NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX one_pending_renewal ON renewal_requests(loan_id) WHERE status='pending';
CREATE TABLE seed_runs (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS probe_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  time TEXT NOT NULL,
  ip TEXT,
  uri TEXT,
  status INTEGER,
  ua TEXT,
  referer TEXT,
  accept TEXT,
  probe TEXT,
  country TEXT,
  asn TEXT,
  colo TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX idx_probe ON probe_logs(probe);
CREATE INDEX idx_ua ON probe_logs(ua);

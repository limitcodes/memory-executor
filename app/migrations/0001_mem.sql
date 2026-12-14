CREATE TABLE settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  overrides TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE memories (
  id INTEGER PRIMARY KEY,
  date TEXT NOT NULL,
  text TEXT NOT NULL
);

CREATE TABLE summaries (
  size INTEGER NOT NULL,
  start INTEGER NOT NULL,
  text TEXT NOT NULL,
  PRIMARY KEY (size, start)
) WITHOUT ROWID;

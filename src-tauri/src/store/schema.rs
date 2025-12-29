pub const CREATE_CARDS_TABLE: &str = r#"
CREATE TABLE IF NOT EXISTS cards (
    id TEXT PRIMARY KEY,
    card_type TEXT NOT NULL,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    body TEXT NOT NULL,
    tags TEXT NOT NULL, -- JSON array
    source_path TEXT,
    updated_at TEXT NOT NULL
);
"#;

pub const CREATE_FTS_TABLE: &str = r#"
CREATE VIRTUAL TABLE IF NOT EXISTS cards_fts USING fts5(
    id UNINDEXED,
    title,
    summary,
    body,
    content='cards',
    content_rowid='rowid'
);
"#;

pub const CREATE_FTS_TRIGGERS: &str = r#"
CREATE TRIGGER IF NOT EXISTS cards_fts_insert AFTER INSERT ON cards BEGIN
    INSERT INTO cards_fts(rowid, id, title, summary, body)
    VALUES (new.rowid, new.id, new.title, new.summary, new.body);
END;

CREATE TRIGGER IF NOT EXISTS cards_fts_delete AFTER DELETE ON cards BEGIN
    INSERT INTO cards_fts(cards_fts, rowid, id, title, summary, body)
    VALUES('delete', old.rowid, old.id, old.title, old.summary, old.body);
END;

CREATE TRIGGER IF NOT EXISTS cards_fts_update AFTER UPDATE ON cards BEGIN
    INSERT INTO cards_fts(cards_fts, rowid, id, title, summary, body)
    VALUES('delete', old.rowid, old.id, old.title, old.summary, old.body);
    INSERT INTO cards_fts(rowid, id, title, summary, body)
    VALUES (new.rowid, new.id, new.title, new.summary, new.body);
END;
"#;


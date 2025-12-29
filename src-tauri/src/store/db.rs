use rusqlite::{Connection, Result as SqlResult};
use std::path::PathBuf;
use tauri::{AppHandle, Manager};
use crate::store::schema;

pub fn get_db_path(app: &AppHandle) -> PathBuf {
    let app_data_dir = app.path()
        .app_data_dir()
        .expect("Failed to get app data dir");
    std::fs::create_dir_all(&app_data_dir).expect("Failed to create app data dir");
    app_data_dir.join("cards.db")
}

pub fn init_db(app: &AppHandle) -> SqlResult<Connection> {
    let db_path = get_db_path(app);
    let conn = Connection::open(db_path)?;
    
    // Create tables
    conn.execute(schema::CREATE_CARDS_TABLE, [])?;
    conn.execute(schema::CREATE_FTS_TABLE, [])?;
    conn.execute_batch(schema::CREATE_FTS_TRIGGERS)?;
    
    Ok(conn)
}

pub fn get_connection(app: &AppHandle) -> SqlResult<Connection> {
    let db_path = get_db_path(app);
    Connection::open(db_path)
}


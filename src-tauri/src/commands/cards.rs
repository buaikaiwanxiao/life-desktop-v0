use tauri::AppHandle;
use serde_json::Value;
use crate::store::{get_connection, init_db, search_cards, Card};

#[tauri::command]
pub fn cards_seed_demo(app: AppHandle) -> Result<(), String> {
    let conn = init_db(&app).map_err(|e| e.to_string())?;
    
    let demo_cards = vec![
        (
            "card-1",
            "protocol",
            "Getting Started with React",
            "Learn the basics of React including components, props, and state management.",
            "React is a JavaScript library for building user interfaces. Start by creating components, passing props, and managing state with hooks.",
            vec!["react", "javascript", "frontend"],
            None,
        ),
        (
            "card-2",
            "results",
            "Performance Optimization Results",
            "Achieved 50% reduction in load time through code splitting and lazy loading.",
            "After implementing code splitting and lazy loading, we saw significant improvements. The initial bundle size was reduced from 2MB to 800KB, and the time to interactive improved from 3.5s to 1.8s.",
            vec!["performance", "optimization", "web"],
            Some("/docs/performance-report.md"),
        ),
        (
            "card-3",
            "troubleshooting",
            "Common Tauri Build Errors",
            "Solutions for frequent Tauri compilation and bundling issues.",
            "If you encounter 'Permission not found' errors, check your capabilities/default.json file. For window API issues, ensure you're using get_webview_window instead of get_window in Tauri 2.0.",
            vec!["tauri", "build", "troubleshooting"],
            None,
        ),
        (
            "card-4",
            "protocol",
            "Database Migration Strategy",
            "Best practices for migrating SQLite databases in production.",
            "Always backup before migration. Use transactions for atomicity. Test migrations on staging first. Consider versioning your schema.",
            vec!["database", "sqlite", "migration"],
            Some("/docs/migration-guide.md"),
        ),
        (
            "card-5",
            "results",
            "User Engagement Metrics",
            "Q4 2024 engagement increased by 35% after UI redesign.",
            "The new interface design led to a 35% increase in daily active users. Session duration increased by 20%, and user retention improved from 60% to 75%.",
            vec!["metrics", "analytics", "ui"],
            None,
        ),
    ];

    for (id, card_type, title, summary, body, tags, source_path) in demo_cards {
        let tags_json = serde_json::to_string(&tags).map_err(|e| e.to_string())?;
        let updated_at = chrono::Utc::now().to_rfc3339();
        
        conn.execute(
            "INSERT OR REPLACE INTO cards (id, card_type, title, summary, body, tags, source_path, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
            rusqlite::params![id, card_type, title, summary, body, tags_json, source_path, updated_at],
        ).map_err(|e| e.to_string())?;
    }

    Ok(())
}

#[tauri::command]
pub fn finder_search(app: AppHandle, query: String) -> Result<serde_json::Value, String> {
    let conn = get_connection(&app).map_err(|e| e.to_string())?;
    let (top3, others) = search_cards(&conn, &query).map_err(|e| e.to_string())?;
    
    Ok(serde_json::json!({
        "top3": top3,
        "others": others
    }))
}

#[tauri::command]
pub fn card_get(app: AppHandle, id: String) -> Result<Card, String> {
    let conn = get_connection(&app).map_err(|e| e.to_string())?;
    
    let mut stmt = conn.prepare("SELECT id, card_type, title, summary, body, tags, source_path, updated_at FROM cards WHERE id = ?1")
        .map_err(|e| e.to_string())?;
    
    let card = stmt.query_row([&id], |row| {
        let tags_json: String = row.get(5)?;
        let tags: Vec<String> = serde_json::from_str(&tags_json).unwrap_or_default();
        
        Ok(Card {
            id: row.get(0)?,
            card_type: row.get(1)?,
            title: row.get(2)?,
            summary: row.get(3)?,
            body: row.get(4)?,
            tags,
            source_path: row.get(6)?,
            updated_at: row.get(7)?,
        })
    }).map_err(|e| e.to_string())?;
    
    Ok(card)
}

#[tauri::command]
pub fn card_update(app: AppHandle, id: String, patch: Value) -> Result<(), String> {
    let conn = get_connection(&app).map_err(|e| e.to_string())?;
    
    // Minimal implementation: only update title and body for now
    let title = patch.get("title").and_then(|v| v.as_str()).unwrap_or("");
    let body = patch.get("body").and_then(|v| v.as_str()).unwrap_or("");
    let updated_at = chrono::Utc::now().to_rfc3339();
    
    conn.execute(
        "UPDATE cards SET title = ?1, body = ?2, updated_at = ?3 WHERE id = ?4",
        rusqlite::params![title, body, updated_at, id],
    ).map_err(|e| e.to_string())?;
    
    Ok(())
}


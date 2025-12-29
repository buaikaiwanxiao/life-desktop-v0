use rusqlite::{Connection, Result as SqlResult};
use crate::store::models::{Card, CardHit};

pub fn search_cards(conn: &Connection, query: &str) -> SqlResult<(Vec<CardHit>, Vec<CardHit>)> {
    if query.trim().is_empty() {
        return Ok((vec![], vec![]));
    }

    // FTS5 search query
    let search_query = format!("{}*", query.trim());
    
    // Search in FTS table and join with cards table
    let sql = r#"
        SELECT 
            c.id,
            c.card_type,
            c.title,
            c.summary,
            c.body,
            c.tags,
            c.source_path,
            c.updated_at,
            snippet(cards_fts, 2, '<mark>', '</mark>', '...', 32) as evidence
        FROM cards_fts
        JOIN cards c ON cards_fts.id = c.id
        WHERE cards_fts MATCH ?
        ORDER BY bm25(cards_fts)
        LIMIT 20
    "#;

    let mut stmt = conn.prepare(sql)?;
    let rows = stmt.query_map([&search_query], |row| {
        let tags_json: String = row.get(5)?;
        let tags: Vec<String> = serde_json::from_str(&tags_json).unwrap_or_default();
        
        Ok(CardHit {
            card: Card {
                id: row.get(0)?,
                card_type: row.get(1)?,
                title: row.get(2)?,
                summary: row.get(3)?,
                body: row.get(4)?,
                tags,
                source_path: row.get(6)?,
                updated_at: row.get(7)?,
            },
            evidence: row.get(8).unwrap_or_default(),
        })
    })?;

    let mut all_hits: Vec<CardHit> = rows.collect::<SqlResult<Vec<_>>>()?;
    
    // Split into top3 and others
    let top3 = all_hits.drain(..std::cmp::min(3, all_hits.len())).collect();
    let others = all_hits;
    
    Ok((top3, others))
}


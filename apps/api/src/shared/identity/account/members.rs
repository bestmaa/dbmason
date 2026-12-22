use super::{Connection, Reply, Result};
use serde_json::json;

pub fn list(db: &Connection, after: i64) -> Result<Reply> {
    let mut query = db.prepare(
        "SELECT u.id,u.name,u.email,u.suspended_at IS NOT NULL,
        (SELECT group_concat(role) FROM user_roles WHERE user_id=u.id)
        FROM users u WHERE u.id>? ORDER BY u.id LIMIT 51",
    )?;
    let mut entries = query
        .query_map([after], |row| {
            let id: i64 = row.get(0)?;
            let name: String = row.get(1)?;
            let email: String = row.get(2)?;
            let suspended: bool = row.get(3)?;
            let roles: String = row.get(4)?;
            let roles = roles.split(',').collect::<Vec<_>>();
            Ok(json!({"id":id,"name":name,"email":email,"roles":roles,"suspended":suspended}))
        })?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    let more = entries.len() > 50;
    entries.truncate(50);
    Ok(Reply::Data(json!({"members":entries,"more":more})))
}

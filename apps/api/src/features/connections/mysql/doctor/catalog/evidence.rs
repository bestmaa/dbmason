use super::{MySqlConnection, privileges, query_as};
pub async fn find(
    db: &mut MySqlConnection,
    user: &str,
    host: &str,
    name: &str,
) -> sqlx::Result<Option<Vec<String>>> {
    let rows: Vec<(Option<String>, String)> =
        query_as(include_str!("rights.sql")).bind(user).bind(host).fetch_all(db).await?;
    if rows.len() > 256 {
        return Ok(None);
    }
    let mut rights = Vec::new();
    for (scope, right) in rows {
        if let Some(pattern) = scope {
            match privileges::matches(&pattern, name, false) {
                Some(true) => return Ok(None),
                None => continue,
                Some(false) => {}
            }
        }
        rights.push(right);
    }
    Ok(Some(rights))
}

use super::{Db, Error, Result, Value, json, query_as, query_scalar};
pub async fn list(db: &mut Db, after: Option<&str>) -> Result<Value> {
    let can_create: bool = query_scalar(
        "SELECT has_database_privilege(current_user,oid,'CREATE') FROM pg_database
 WHERE datname=current_database() AND NOT datistemplate AND current_user=session_user
 AND current_setting('server_version_num')::int>=170000",
    )
    .fetch_optional(&mut *db)
    .await?
    .ok_or(Error::Forbidden)?;
    let mut items = rows(db, None, after).await?;
    let truncated = items.len() > 25;
    items.truncate(25);
    Ok(json!({"status":"listed","canCreate":can_create,"schemas":items,"truncated":truncated}))
}
pub async fn rows(db: &mut Db, name: Option<&str>, after: Option<&str>) -> Result<Vec<Value>> {
    let raw: Vec<(String,)> =
        query_as(include_str!("inventory.sql")).bind(name).bind(after).fetch_all(db).await?;
    raw.into_iter().map(|(text,)| serde_json::from_str(&text).map_err(|_| Error::Remote)).collect()
}

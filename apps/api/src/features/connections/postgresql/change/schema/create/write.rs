use super::{AssertSqlSafe, Create, Db, Error, Result, ident, query, query_scalar};
pub async fn execute(db: &mut Db, c: &Create, owner: &str) -> Result<()> {
    let sql = format!("CREATE SCHEMA {} AUTHORIZATION {}", ident(&c.name), ident(&c.owner));
    query(AssertSqlSafe(sql)).execute(&mut *db).await.map_err(classify)?;
    let exact: bool = query_scalar(
        "SELECT EXISTS(SELECT FROM pg_namespace n JOIN pg_roles o ON n.nspowner=o.oid
 WHERE n.nspname::text=$1 AND o.rolname::text=$2 AND o.oid=$3::text::oid
 AND coalesce(n.nspacl,acldefault('n',o.oid))=acldefault('n',o.oid))",
    )
    .bind(&c.name)
    .bind(&c.owner)
    .bind(owner)
    .fetch_one(db)
    .await?;
    exact.then_some(()).ok_or(Error::Conflict)
}
fn classify(error: sqlx::Error) -> Error {
    let code = error.as_database_error().and_then(|e| e.code());
    match code.as_deref() {
        Some("42P06" | "23505") => Error::Conflict,
        Some("42501") => Error::Forbidden,
        _ => Error::Remote,
    }
}

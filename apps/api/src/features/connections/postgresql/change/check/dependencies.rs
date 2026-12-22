use super::{Db, Result};
pub async fn list(db: &mut Db, oid: &str) -> Result<Vec<String>> {
    Ok(sqlx::query_scalar(
        "SELECT DISTINCT
 coalesce(d.datname::text, target.datname::text,'cluster') || ': ' ||
 s.classid::regclass::text || ' #' || s.objid::text || ' (' ||
 CASE s.deptype WHEN 'o' THEN 'owner' WHEN 'a' THEN 'privileges'
 WHEN 'i' THEN 'initial privileges' WHEN 'r' THEN 'policy' ELSE 'dependency' END || ')'
 FROM pg_shdepend s LEFT JOIN pg_database d ON d.oid=s.dbid
 LEFT JOIN pg_database target ON s.classid='pg_database'::regclass AND s.objid=target.oid
 WHERE s.refclassid='pg_authid'::regclass AND s.refobjid=$1::text::oid
 ORDER BY 1 LIMIT 101",
    )
    .bind(oid)
    .fetch_all(db)
    .await?)
}

use super::{Db, Plan, Result, query_scalar};
const KEYS: &str = "SELECT a.attname::text FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 JOIN pg_index i ON i.indrelid=c.oid
 CROSS JOIN LATERAL generate_series(0,i.indnkeyatts-1) part
 JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum=i.indkey[part]
 WHERE n.nspname=$1 AND c.relname=$2 AND c.relkind='r' AND i.indisprimary
 AND i.indisvalid AND i.indimmediate ORDER BY part LIMIT 5";
pub async fn ordered(db: &mut Db, p: &Plan) -> Result<Vec<String>> {
    if p.criteria.is_none() {
        return Ok(vec![]);
    }
    normalize(db).await?;
    Ok(query_scalar(KEYS).bind(&p.schema).bind(&p.table).fetch_all(db).await?)
}
pub async fn normalize(db: &mut Db) -> Result<()> {
    sqlx::query("SET LOCAL TIME ZONE 'UTC'").execute(&mut *db).await?;
    sqlx::query("SET LOCAL DateStyle='ISO, YMD'").execute(&mut *db).await?;
    Ok(())
}

use super::{Db, Plan, Result, query_scalar};
const KEYS: &str = "SELECT COLUMN_NAME FROM information_schema.statistics
 WHERE BINARY TABLE_SCHEMA=BINARY DATABASE() AND BINARY TABLE_NAME=BINARY ?
 AND INDEX_NAME='PRIMARY' ORDER BY SEQ_IN_INDEX LIMIT 5";
pub async fn ordered(db: &mut Db, p: &Plan) -> Result<Vec<String>> {
    if p.criteria.is_none() {
        return Ok(vec![]);
    }
    normalize(db).await?;
    Ok(query_scalar(KEYS).bind(&p.table).fetch_all(db).await?)
}
pub async fn normalize(db: &mut Db) -> Result<()> {
    sqlx::query("SET SESSION time_zone='+00:00'").execute(&mut *db).await?;
    Ok(())
}

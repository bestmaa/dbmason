mod ordered;
use super::{Db, Plan, Result, query_scalar};
pub use ordered::{normalize, ordered as primary};
const PRIMARY: &str = "SELECT a.attname::text FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 JOIN pg_index i ON i.indrelid=c.oid JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum=i.indkey[0]
 WHERE n.nspname=$1 AND c.relname=$2 AND c.relkind='r' AND i.indisprimary
 AND i.indisvalid AND i.indimmediate AND i.indnkeyatts=1 AND a.atttypid IN (20,21,23)";
pub async fn single(db: &mut Db, p: &Plan) -> Result<Option<String>> {
    if !p.window.paged() && !p.window.cell() {
        return Ok(None);
    }
    Ok(query_scalar(PRIMARY).bind(&p.schema).bind(&p.table).fetch_optional(db).await?)
}

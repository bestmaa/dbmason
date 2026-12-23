mod links;
use super::{Db, Output, Plan, Result, Value, query_as};
const COLUMNS: &str = "SELECT a.attname::text,t.typname::text,
 CASE WHEN a.attnotnull THEN 'NO' ELSE 'YES' END,a.attnum::text
 FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
 JOIN pg_catalog.pg_attribute a ON c.oid=a.attrelid JOIN pg_catalog.pg_type t ON t.oid=a.atttypid
 WHERE n.nspname=$1 AND c.relname=$2 AND c.relkind='r' AND a.attnum>0 AND NOT a.attisdropped
 AND has_schema_privilege(n.oid,'USAGE') AND has_table_privilege(c.oid,'SELECT')
 ORDER BY a.attnum LIMIT 201";
pub async fn run(db: &mut Db, p: &Plan, links: bool) -> Result<Value> {
    let rows = query_as(COLUMNS).bind(&p.schema).bind(&p.table).fetch_all(&mut *db).await?;
    if rows.is_empty() || !links {
        return Output::metadata(false, rows);
    }
    let rows = query_as(links::SQL).bind(&p.schema).bind(&p.table).fetch_all(db).await?;
    Output::metadata(true, rows)
}

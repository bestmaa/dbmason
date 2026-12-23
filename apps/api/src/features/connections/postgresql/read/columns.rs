use super::{AssertSqlSafe, Db, Error, Plan, Result, query_as};
const COLUMNS: &str = "SELECT a.attname::text,(a.atttypid IN
 (16,20,21,23,25,700,701,1042,1043,1082,1083,1114,1184,1700,2950,3802)
 AND a.attgenerated='' AND a.attidentity IN ('','a','d')) FROM pg_attribute a
 JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON c.relnamespace=n.oid
 JOIN pg_am am ON am.oid=c.relam
 WHERE n.nspname=$1 AND c.relname=$2 AND c.relkind='r' AND am.amname='heap'
 AND NOT c.relhasrules AND a.attnum>0 AND NOT a.attisdropped
 AND has_schema_privilege(n.oid,'USAGE') AND has_table_privilege(c.oid,'SELECT')
 AND NOT EXISTS (SELECT FROM pg_policy p JOIN pg_depend d ON d.classid='pg_policy'::regclass
 AND d.objid=p.oid WHERE p.polrelid=c.oid AND d.refclassid IN ('pg_proc'::regclass,'pg_operator'::regclass))
 ORDER BY a.attnum LIMIT 513";
pub async fn resolve(db: &mut Db, p: &Plan, table: &str) -> Result<Vec<String>> {
    let lock = format!("LOCK TABLE ONLY {table} IN ACCESS SHARE MODE");
    sqlx::query(AssertSqlSafe(lock)).execute(&mut *db).await.map_err(super::failure::map)?;
    let columns: Vec<(String, bool)> = query_as(COLUMNS).bind(&p.schema).bind(&p.table).fetch_all(db).await?;
    if columns.len() > 512 || (p.columns.is_empty() && columns.iter().any(|(_, safe)| !*safe)) {
        return Err(Error::Invalid);
    }
    p.columns(columns.into_iter().filter_map(|(name, safe)| safe.then_some(name)).collect())
}

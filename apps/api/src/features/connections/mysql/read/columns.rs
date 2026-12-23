use super::{Db, Error, Plan, Result, query_as};
const COLUMNS: &str = "SELECT c.COLUMN_NAME,CAST((c.GENERATION_EXPRESSION=''
 AND c.DATA_TYPE IN ('tinyint','smallint','mediumint','int','bigint','decimal','float','double',
 'char','varchar','tinytext','text','mediumtext','longtext','date','time','timestamp','datetime','json')) AS SIGNED)
 FROM information_schema.columns c JOIN information_schema.tables t USING(TABLE_SCHEMA,TABLE_NAME)
 WHERE t.TABLE_TYPE='BASE TABLE' AND t.ENGINE='InnoDB' AND t.TABLE_SCHEMA=DATABASE()
 AND BINARY t.TABLE_NAME=BINARY ?
 ORDER BY c.ORDINAL_POSITION LIMIT 513";
pub async fn resolve(db: &mut Db, p: &Plan) -> Result<Vec<String>> {
    let columns: Vec<(String, i64)> =
        query_as(COLUMNS).bind(&p.table).fetch_all(db).await.map_err(super::failure::map)?;
    if columns.len() > 512 || (p.columns.is_empty() && columns.iter().any(|(_, safe)| *safe != 1)) {
        return Err(Error::Invalid);
    }
    p.columns(columns.into_iter().filter_map(|(name, safe)| (safe == 1).then_some(name)).collect())
}

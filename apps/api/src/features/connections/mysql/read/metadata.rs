mod links;
use super::{Db, Output, Plan, Result, Value, query_as};
const COLUMNS: &str = "SELECT c.COLUMN_NAME,c.DATA_TYPE,c.IS_NULLABLE,CAST(c.ORDINAL_POSITION AS CHAR)
 FROM information_schema.columns c JOIN information_schema.tables t USING(TABLE_SCHEMA,TABLE_NAME)
 WHERE t.TABLE_SCHEMA=DATABASE() AND BINARY t.TABLE_NAME=BINARY ?
 AND t.TABLE_TYPE='BASE TABLE' AND t.ENGINE='InnoDB' AND FIND_IN_SET('select',LOWER(c.PRIVILEGES))>0
 ORDER BY c.ORDINAL_POSITION LIMIT 201";
pub async fn run(db: &mut Db, p: &Plan, links: bool) -> Result<Value> {
    let rows = query_as(COLUMNS).bind(&p.table).fetch_all(&mut *db).await?;
    if rows.is_empty() || !links {
        return Output::metadata(false, rows);
    }
    let rows = query_as(links::SQL).bind(&p.table).fetch_all(db).await?;
    Output::metadata(true, rows)
}

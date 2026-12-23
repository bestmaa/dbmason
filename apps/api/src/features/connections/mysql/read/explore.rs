use super::{Db, Error, Explore, Level, Output, Result, Value, query_as};
const DATABASES: &str = "SELECT SCHEMA_NAME,'database' FROM information_schema.schemata
 WHERE LOWER(SCHEMA_NAME) NOT IN ('mysql','sys','information_schema','performance_schema')
 AND LOCATE(LOWER(?),LOWER(SCHEMA_NAME))>0 ORDER BY BINARY SCHEMA_NAME LIMIT 101 OFFSET ?";
const RELATIONS: &str = "SELECT t.TABLE_NAME,CASE WHEN t.TABLE_TYPE='VIEW' THEN 'view'
 WHEN t.ENGINE='InnoDB' THEN 'table' ELSE 'other table' END
 FROM information_schema.tables t WHERE BINARY t.TABLE_SCHEMA=BINARY DATABASE()
 AND t.TABLE_TYPE IN ('BASE TABLE','VIEW') AND LOCATE(LOWER(?),LOWER(t.TABLE_NAME))>0
 AND EXISTS(SELECT 1 FROM information_schema.columns c WHERE c.TABLE_SCHEMA=t.TABLE_SCHEMA
 AND c.TABLE_NAME=t.TABLE_NAME AND FIND_IN_SET('select',LOWER(c.PRIVILEGES))>0)
 ORDER BY BINARY t.TABLE_NAME LIMIT 101 OFFSET ?";
pub async fn run(db: &mut Db, page: &Explore) -> Result<Value> {
    let sql = match page.level {
        Level::Databases => DATABASES,
        Level::Relations => RELATIONS,
        Level::Schemas => return Err(Error::Invalid),
    };
    Output::nodes(query_as(sql).bind(&page.search).bind(page.offset as i64).fetch_all(db).await?)
}

mod sql;
use super::{Db, Error, Explore, Level, Output, Result, Value, query_as, query_scalar};
pub(super) use sql::VISIBLE as VISIBLE_SCHEMA;
pub fn statement(level: &Level) -> &'static str {
    match level {
        Level::Databases => sql::DATABASES,
        Level::Schemas => sql::SCHEMAS,
        Level::Relations => sql::RELATIONS,
    }
}
pub async fn run(db: &mut Db, page: &Explore) -> Result<Value> {
    let mut query = query_as(statement(&page.level)).bind(&page.search).bind(page.offset as i64);
    if matches!(page.level, Level::Relations) {
        let visible: bool = query_scalar(sql::VISIBLE).bind(&page.schema).fetch_one(&mut *db).await?;
        if !visible {
            return Err(Error::Forbidden);
        }
        query = query.bind(&page.schema);
    }
    Output::nodes(query.fetch_all(db).await?)
}

use super::super::inspection::{Attribute, IndexPart};
use super::{Db, Plan, Report, Result, Value, columns, query_as};
pub async fn run(db: &mut Db, p: &Plan, mut report: Report, visible: Vec<columns::Column>) -> Result<Value> {
    let parts: Vec<IndexPart> =
        query_as(include_str!("indexes.sql")).bind(&p.schema).bind(&p.table).fetch_all(&mut *db).await?;
    report.indexes(&visible, &parts);
    let details: Vec<Attribute> =
        query_as(include_str!("attributes.sql")).bind(&p.schema).bind(&p.table).fetch_all(db).await?;
    report.describe(visible, details)
}

mod links;
use super::{Db, Output, Plan, Result, Value, columns, query_as};
pub async fn run(db: &mut Db, p: &Plan, links: bool) -> Result<Value> {
    let visible = columns::visible(db, p).await?;
    if !links {
        return Output::metadata(false, visible);
    }
    let mut rows: Vec<columns::Column> =
        query_as(links::SQL).bind(&p.schema).bind(&p.table).fetch_all(db).await?;
    rows.retain(|row| visible.iter().any(|col| col.0 == row.0) && Plan::publishable(&row.3));
    Output::metadata(true, rows)
}

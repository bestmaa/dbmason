use super::{AssertSqlSafe, Db, Error, Output, Plan, Result, query_as};

const COLUMNS: &str = include_str!("columns.sql");

pub type Column = (String, String, String, String);

pub async fn visible(db: &mut Db, p: &Plan) -> Result<Vec<Column>> {
    let mut rows: Vec<Column> = query_as(COLUMNS).bind(&p.schema).bind(&p.table).fetch_all(db).await?;
    if rows.len() > 512 {
        return Err(Error::Invalid);
    }
    rows.retain(|row| Plan::publishable(&row.0));
    if rows.is_empty() {
        return Err(Error::Forbidden);
    }
    Ok(rows)
}

pub async fn locked(db: &mut Db, p: &Plan, table: &str) -> Result<Vec<Column>> {
    // A column grant permits a zero-row read. Hold its relation lock through the final projection.
    visible(db, p).await?;
    let lock = format!("SELECT 1 FROM ONLY {table} LIMIT 0");
    sqlx::query(AssertSqlSafe(lock)).execute(&mut *db).await.map_err(super::failure::map)?;
    visible(db, p).await
}
pub async fn resolve(db: &mut Db, p: &Plan, table: &str) -> Result<Output> {
    let columns = locked(db, p, table).await?;
    let keys = super::key::primary(db, p).await?;
    let search = super::browse::Search::resolve(p, &columns, &keys)?;
    let names = columns.into_iter().map(|row| row.0).collect();
    Output::projection(p, names, super::key::single(db, p).await?, search)
}

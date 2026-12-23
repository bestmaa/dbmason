use super::super::super::query::quote;
use super::super::{Db, Error, ReportSource, Result, columns, failure};
use super::{LIMIT, locked};
use sqlx::AssertSqlSafe;

pub async fn read(db: &mut Db, source: &ReportSource) -> Result<Vec<columns::Column>> {
    let before = locked(db, source).await?;
    let projection = before.iter().take(LIMIT).map(|column| quote(&column.0)).collect::<Vec<_>>().join(",");
    let table = format!("{}.{}", quote(&source.schema), quote(&source.table));
    let sql = format!("SELECT {projection} FROM ONLY {table} LIMIT 0");
    sqlx::query(AssertSqlSafe(sql)).persistent(false).execute(&mut *db).await.map_err(failure::map)?;
    if columns::visible(db, &source.plan()).await? != before {
        return Err(Error::Forbidden);
    }
    Ok(before)
}

use super::super::super::{
    AssertSqlSafe, Db, Error, Plan, Result, columns, failure, query, query_identifier,
};

pub(super) async fn read(db: &mut Db, p: &Plan) -> Result<Vec<String>> {
    let names = visible(db, p).await?;
    if names.is_empty() {
        return Ok(names);
    }
    let projection = names.iter().map(|name| query::quote(name)).collect::<Vec<_>>().join(",");
    let table = format!("{}.{}", query::quote(&p.schema), query::quote(&p.table));
    let sql = format!("SELECT {projection} FROM ONLY {table} LIMIT 0");
    sqlx::query(AssertSqlSafe(sql)).persistent(false).execute(&mut *db).await.map_err(failure::map)?;
    if visible(db, p).await? != names {
        return Err(Error::Invalid);
    }
    Ok(names)
}

async fn visible(db: &mut Db, p: &Plan) -> Result<Vec<String>> {
    Ok(columns::visible(db, p)
        .await?
        .into_iter()
        .map(|column| column.0)
        .filter(|name| query_identifier(name))
        .collect())
}

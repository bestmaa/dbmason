use super::{AssertSqlSafe, Db, Plan, Result, Row, Value, columns, query};
use futures_util::TryStreamExt;
pub async fn run(db: &mut Db, p: &Plan) -> Result<Value> {
    let table = format!("{}.{}", query::quote(&p.schema), query::quote(&p.table));
    let mut output = columns::resolve(db, p, &table).await?;
    let sql = query::build(p, &table, output.names(), output.key());
    let width = output.names().len();
    let mut rows = sqlx::query(AssertSqlSafe(sql))
        .persistent(false)
        .bind((p.limit + 1) as i64)
        .bind(p.offset as i64)
        .fetch(db);
    while let Some(row) = rows.try_next().await.map_err(super::failure::map)? {
        let values = (0..width).map(|i| row.try_get(i)).collect::<sqlx::Result<Vec<Option<String>>>>()?;
        if !output.push(values)? {
            break;
        }
    }
    output.finish()
}

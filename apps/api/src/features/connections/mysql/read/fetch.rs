use super::{AssertSqlSafe, Db, Plan, Result, Row, Value, columns, query};
use futures_util::TryStreamExt;
pub async fn run(db: &mut Db, p: &Plan) -> Result<Value> {
    let mut output = columns::resolve(db, p).await?;
    let (sql, args) = query::build(p, &output);
    let width = output.names().len();
    let request = sqlx::query(AssertSqlSafe(sql)).persistent(false);
    let request = args.into_iter().fold(request, |q, v| q.bind(v));
    let request = request.bind((p.limit + 1) as i64).bind(p.skip());
    let mut rows = request.fetch(db);
    while let Some(row) = rows.try_next().await.map_err(super::failure::map)? {
        let values = (0..width).map(|i| row.try_get(i)).collect::<sqlx::Result<Vec<Option<String>>>>()?;
        if !output.push(values)? {
            break;
        }
    }
    output.finish()
}

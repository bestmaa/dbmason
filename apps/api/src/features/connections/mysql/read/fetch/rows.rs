mod emit;
use super::super::{AssertSqlSafe, Db, Output, Plan, Result, Value, failure};
use super::StreamJob;
use futures_util::TryStreamExt;

pub(super) async fn read(
    db: &mut Db,
    p: &Plan,
    mut output: Output,
    (sql, args): (String, Vec<String>),
    job: Option<&StreamJob>,
) -> Result<Value> {
    if let Some(job) = job {
        job.columns(output.names()).await?;
    }
    let request = sqlx::query(AssertSqlSafe(sql)).persistent(false);
    let request = args.into_iter().fold(request, |q, v| q.bind(v));
    let request = request.bind((p.limit + 1) as i64).bind(p.skip());
    let mut rows = request.fetch(db);
    while let Some(row) = rows.try_next().await.map_err(failure::map)? {
        if !emit::push(&mut output, row, job).await? {
            break;
        }
    }
    output.finish()
}

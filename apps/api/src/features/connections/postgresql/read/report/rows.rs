use super::{Db, Output, Report, Result, failure};
use futures_util::TryStreamExt;
use sqlx::{AssertSqlSafe, Row};

pub async fn read(db: &mut Db, report: &Report, (sql, args): (String, Vec<String>)) -> Result<Output> {
    let mut output = Output::new(report.names(), report.limit);
    let request = sqlx::query(AssertSqlSafe(sql)).persistent(false);
    let request = request.bind((report.limit + 1) as i64);
    let request = args.into_iter().fold(request, |q, v| q.bind(v));
    let mut rows = request.fetch(db);
    while let Some(row) = rows.try_next().await.map_err(failure::map)? {
        let values = (0..output.names().len())
            .map(|i| row.try_get(i))
            .collect::<sqlx::Result<Vec<Option<String>>>>()?;
        if !output.push(values)? {
            break;
        }
    }
    Ok(output)
}

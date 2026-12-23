mod rows;
use super::{Db, Plan, Result, Value, columns, query};
use crate::features::connections::read::StreamJob;
pub async fn run(db: &mut Db, p: &Plan) -> Result<Value> {
    read(db, p, None).await
}
pub async fn stream(db: &mut Db, p: &Plan, job: &StreamJob) -> Result<Value> {
    read(db, p, Some(job)).await
}
async fn read(db: &mut Db, p: &Plan, job: Option<&StreamJob>) -> Result<Value> {
    let output = columns::resolve(db, p).await?;
    let (sql, args) = query::build(p, &output);
    rows::read(db, p, output, (sql, args), job).await
}
pub async fn execute(
    db: &mut Db,
    p: &Plan,
    output: super::Output,
    sql: String,
    args: Vec<String>,
) -> Result<Value> {
    rows::read(db, p, output, (sql, args), None).await
}

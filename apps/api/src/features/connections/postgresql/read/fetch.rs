mod export;
mod materialize;
mod rows;
use super::{Db, Plan, Result, Value, columns, query};
use crate::features::connections::read::StreamJob;
pub use export::run as run_export;
pub async fn run(db: &mut Db, p: &Plan) -> Result<Value> {
    let (output, _) = materialize::read(db, p, None).await?;
    output.finish()
}
pub async fn stream(db: &mut Db, p: &Plan, job: &StreamJob) -> Result<Value> {
    let (output, _) = materialize::read(db, p, Some(job)).await?;
    output.finish()
}
pub async fn execute(
    db: &mut Db,
    p: &Plan,
    output: super::Output,
    sql: String,
    args: Vec<String>,
) -> Result<Value> {
    rows::read(db, p, output, (sql, args), None).await?.finish()
}

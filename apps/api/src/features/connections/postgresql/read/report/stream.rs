use super::{Db, Report, Result, Session, Value};
use crate::features::connections::read::StreamJob;

pub async fn run(db: &mut Db, ctx: &Session<'_>, report: &Report, job: &StreamJob) -> Result<Value> {
    let output = super::run(db, ctx, report).await?;
    job.columns(output.names()).await?;
    for row in output.rows() {
        job.row(row).await?;
    }
    output.finish()
}

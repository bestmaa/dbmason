use super::super::super::{Db, Error, Operation, Result, Session, Value, fetch, report};
use super::StreamJob;
use crate::features::connections::read::export::Export;

pub async fn run(db: &mut Db, ctx: &Session<'_>, spec: &Export, job: &StreamJob) -> Result<Value> {
    match spec.operation() {
        Operation::Report(plan) => {
            let output = report::run(db, ctx, plan).await?;
            job.export(&output, spec).await
        }
        Operation::Page(_) | Operation::Search { .. } => fetch::run_export(db, ctx, spec, job).await,
        _ => Err(Error::Invalid),
    }
}

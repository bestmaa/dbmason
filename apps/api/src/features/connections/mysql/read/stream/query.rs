mod export;
use super::super::{
    Connection, Db, Error, Operation, Result, Session, Value, check, configure, fetch, report,
};
use super::StreamJob;

pub(super) async fn read(db: &mut Db, ctx: &Session<'_>, job: &StreamJob) -> Result<Value> {
    let request = ctx.request;
    let host = request.host.as_deref().ok_or(Error::Invalid)?;
    configure(db).await?;
    let mut tx = db.begin().await?;
    let result = async {
        check(&mut tx, &request.user, host, &request.database).await.map_err(|_| Error::Forbidden)?;
        match &request.operation {
            Operation::Report(plan) => report::run_stream(&mut tx, ctx, plan, job).await,
            Operation::Export(spec) => export::run(&mut tx, ctx, spec, job).await,
            _ => fetch::stream(&mut tx, ctx.plan.as_ref().ok_or(Error::Invalid)?, job).await,
        }
    }
    .await;
    tx.rollback().await?;
    result
}

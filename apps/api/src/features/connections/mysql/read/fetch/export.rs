use super::super::{Error, Session, check};
use super::{Db, Result, StreamJob, Value, columns, materialize};
use crate::features::connections::read::export::{Export, ExportKind};

pub async fn run(db: &mut Db, ctx: &Session<'_>, spec: &Export, job: &StreamJob) -> Result<Value> {
    let plan = ctx.plan.as_ref().ok_or(Error::Invalid)?;
    let (mut output, before) = materialize::read(db, plan, None).await?;
    output.set_export_kinds(ExportKind::projection(output.names(), &before)?)?;
    let request = ctx.request;
    let host = request.host.as_deref().ok_or(Error::Invalid)?;
    check(db, &request.user, host, &request.database).await.map_err(|_| Error::Forbidden)?;
    let after = columns::locked(db, plan).await?;
    if before != after {
        return Err(Error::Forbidden);
    }
    job.export(&output, spec).await
}

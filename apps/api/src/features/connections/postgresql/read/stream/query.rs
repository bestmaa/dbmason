use super::super::{Connection, Db, Error, Result, Session, Value, check, configure, fetch};
use super::StreamJob;

pub(super) async fn read(db: &mut Db, ctx: &Session<'_>, job: &StreamJob) -> Result<Value> {
    let request = ctx.request;
    let plan = ctx.plan.as_ref().ok_or(Error::Invalid)?;
    let mut tx = db.begin().await?;
    let result = async {
        configure(&mut tx).await?;
        check(&mut tx, &request.user, &request.database, true).await.map_err(|_| Error::Forbidden)?;
        fetch::stream(&mut tx, plan, job).await
    }
    .await;
    tx.rollback().await?;
    result
}

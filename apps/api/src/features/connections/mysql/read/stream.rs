mod query;
mod target;
use super::{Error, Operation, Result, Session, Value};
use crate::features::connections::read::StreamJob;
use tokio::time::{Duration, timeout};

pub async fn run(ctx: &Session<'_>, job: &StreamJob) -> Result<Value> {
    let op = &ctx.request.operation;
    if !matches!(op, Operation::Query { .. } | Operation::Report(_) | Operation::Export(_)) {
        return Err(Error::Invalid);
    }
    let (mut db, mut control) = tokio::select! {
        biased;
        _ = job.cancelled() => return Err(Error::Cancelled),
        opened = target::open(ctx) => opened?,
    };
    let result = tokio::select! {
        biased;
        _ = job.cancelled() => Err(Error::Cancelled),
        result = query::read(&mut db, ctx, job) => result,
    };
    if matches!(result, Err(Error::Cancelled)) {
        // Keep the dedicated data connection alive until its named lock has disappeared.
        // Killing the session rolls back its read-only transaction and closes server work.
        let stopped = timeout(Duration::from_millis(900), control.stop()).await;
        drop(db);
        return if matches!(stopped, Ok(Ok(()))) { Err(Error::Cancelled) } else { Err(Error::Remote) };
    }
    result
}

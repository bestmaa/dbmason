mod deadline;
use super::super::{App, Error, Request, Result, StreamJob, Value, json};

pub async fn run(app: &App, engine: &str, request: &Request, job: &StreamJob, id: &str) -> Result<Value> {
    job.send(json!({"kind":"job", "id":id})).await?;
    let _permits = tokio::select! {
        biased;
        _ = job.cancelled() => return Err(Error::Cancelled),
        result = app.reads.enter() => result?,
    };
    let admin = tokio::select! {
        biased;
        _ = job.cancelled() => return Err(Error::Cancelled),
        result = super::super::super::service::load::open(&job.store, &job.token, request, engine) => result?,
    };
    let work = super::super::super::dispatch::stream(engine, request, &admin, job);
    let result = deadline::run(job, work).await;
    match result {
        Ok(data) => {
            job.authorize().await?;
            job.reason().map_or(Ok(data), Err)
        }
        Err(Error::Cancelled) => Err(job.reason().unwrap_or(Error::Cancelled)),
        Err(error) => Err(error),
    }
}

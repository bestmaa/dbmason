mod session;
use super::{Error, Request, Result, Secret, StreamJob, Value, mysql, postgresql};
pub async fn run(engine: &str, r: &Request, admin: &Secret) -> Result<Value> {
    let session = session::open(engine, r, admin, None).await?;
    match engine {
        "postgresql" => postgresql::read::run(&session).await,
        "mysql" => mysql::read::run(&session).await,
        _ => Err(Error::Invalid),
    }
}

pub async fn stream(engine: &str, r: &Request, admin: &Secret, job: &StreamJob) -> Result<Value> {
    let session = session::open(engine, r, admin, Some(job)).await?;
    match engine {
        "postgresql" => postgresql::read::run_stream(&session, job).await,
        "mysql" => mysql::read::run_stream(&session, job).await,
        _ => Err(Error::Invalid),
    }
}

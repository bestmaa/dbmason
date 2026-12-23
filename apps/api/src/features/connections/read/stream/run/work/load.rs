use super::super::super::super::{Request, Result, Secret, StreamJob, service};

pub async fn open(job: &StreamJob, request: &Request, engine: &str) -> Result<Secret> {
    if job.export {
        job.authorize().await?;
    }
    service::load::open(&job.store, &job.token, request, engine).await
}

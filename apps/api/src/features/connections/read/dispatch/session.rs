use super::super::{Error, Plan, Request, Result, Secret, Session, StreamJob, network};

pub async fn open<'a>(
    engine: &str,
    request: &'a Request,
    admin: &'a Secret,
    job: Option<&StreamJob>,
) -> Result<Session<'a>> {
    let plan = Plan::from_request(request, engine == "postgresql")?;
    let mut target = admin.target.clone();
    target.username.clone_from(&request.user);
    target.database.clone_from(&request.database);
    let resolve = network::resolve(&target.host, target.port);
    let ip = match job {
        Some(job) => {
            tokio::select! { biased; _ = job.cancelled() => return Err(Error::Cancelled), result = resolve => result? }
        }
        None => resolve.await?,
    };
    let reader = Secret { target, password: request.password.clone() };
    Ok(Session { request, admin, reader, ip, plan })
}

mod load;
use super::{App, Error, Request, Result, Value, audit, dispatch};
use tokio::time::{Duration, timeout};
pub async fn execute(app: &App, token: &str, engine: &str, request: Request) -> Result<Value> {
    let store = app.store.as_ref().ok_or(Error::Forbidden)?;
    request.validate(engine)?;
    let _permits = app.reads.enter().await?;
    let admin = load::open(store, token, &request, engine).await?;
    let mut key = [0; 16];
    getrandom::fill(&mut key).map_err(|_| Error::Store)?;
    let id = hex::encode(key);
    audit::record(store, token, &request, &id, "requested").await?;
    let work = dispatch::run(engine, &request, &admin);
    let result = timeout(Duration::from_secs(7), work).await.unwrap_or(Err(Error::Timeout));
    let outcome = if result.is_ok() { "succeeded" } else { "failed" };
    audit::record(store, token, &request, &id, outcome).await?;
    result
}

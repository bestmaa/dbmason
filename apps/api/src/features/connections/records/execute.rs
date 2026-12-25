use super::{Arc, Context, Error, Reason, Request, Result, Store, Value, audit, run};
use tokio::time::{Duration, timeout};
pub async fn dispatch(store: &Arc<Store>, token: &str, r: Request) -> Result<Value> {
    let event = audit::start(&r)?;
    let mut event = event.start(store, token, Some(r.connection.id.clone())).await?;
    let ctx = Context { store, token, request: &r };
    let result = timeout(Duration::from_secs(10), run(&ctx)).await.unwrap_or(Err(Error::Timeout));
    let reason = match &result {
        Ok(data) if data["status"] == "blocked" => Reason::Blocked,
        Ok(data) if let Some(proof) = data["proof"].as_str() => {
            event.link(proof);
            Reason::Preview
        }
        Ok(_) => Reason::Verified,
        Err(Error::Remote | Error::Timeout) if r.confirm.is_some() => Reason::Uncertain,
        _ => Reason::from_result(&result),
    };
    event.finish(store, reason).await?;
    result
}

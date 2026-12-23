pub(super) mod load;
use super::{App, Error, Operation, Request, Result, Value, activity, dispatch, storage};
use tokio::time::{Duration, timeout};
pub async fn execute(app: &App, token: &str, engine: &str, request: Request) -> Result<Value> {
    let store = app.store.as_ref().ok_or(Error::Denied)?;
    store.authorized(token, |_, actor| actor.catalog.then_some(()).ok_or(Error::Forbidden)).await?;
    if matches!(&request.operation, Operation::Export(_)) {
        return Err(Error::Invalid);
    }
    request.validate(engine)?;
    let capture = activity::capture(store, token, engine, &request).await;
    let _permits = app.reads.enter().await?;
    let admin = load::open(store, token, &request, engine).await?;
    let work = dispatch::run(engine, &request, &admin);
    let result = timeout(Duration::from_secs(7), work).await.unwrap_or(Err(Error::Timeout));
    let result = store
        .authorized(token, move |db, actor| {
            if !actor.catalog {
                return Err(Error::Forbidden);
            }
            storage::load(db, &request.connection)?;
            result
        })
        .await;
    activity::record(store, token, capture, result.is_ok()).await;
    result
}

use super::super::super::{App, Operation, Registration, Request, Result, Store, history};
use super::{Arc, Event, actor, audit};
use crate::shared::identity::Reason;

pub async fn admit(
    app: &App,
    store: &Arc<Store>,
    token: &str,
    engine: &str,
    request: &Request,
) -> Result<(Registration, Event, Option<history::Capture>)> {
    if !matches!(&request.operation, Operation::Export(_)) {
        let owner = actor(store, token, request).await?;
        let capture = history::capture(store, token, engine, request).await;
        let registration = app.jobs.register(owner, token, engine)?;
        return Ok((registration, audit(store, token, engine, request).await?, capture));
    }
    let event = audit(store, token, engine, request).await?;
    let registered =
        actor(store, token, request).await.and_then(|owner| app.jobs.register(owner, token, engine));
    let reason = Reason::from_result(&registered);
    match registered {
        Ok(registration) => Ok((registration, event, None)),
        Err(error) => {
            event.finish(store, reason).await?;
            Err(error)
        }
    }
}

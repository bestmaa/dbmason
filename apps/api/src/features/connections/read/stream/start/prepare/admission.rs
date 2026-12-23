mod export;
use super::super::super::{App, Operation, Registration, Request, Result, Store, activity};
use super::{Arc, Event, actor, audit};

pub async fn admit(
    app: &App,
    store: &Arc<Store>,
    token: &str,
    engine: &str,
    request: &Request,
) -> Result<(Registration, Event, activity::Capture)> {
    if matches!(&request.operation, Operation::Export(_)) {
        return export::admit(app, store, token, engine, request).await;
    }
    let owner = actor(store, token, request).await?;
    let capture = activity::capture(store, token, engine, request).await;
    let registration = app.jobs.register(owner, token, engine)?;
    Ok((registration, audit(store, token, engine, request).await?, capture))
}

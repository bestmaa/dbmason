use super::{App, Arc, Event, Registration, Request, Result, Store, activity, actor, audit};
use crate::shared::identity::Reason;

pub async fn admit(
    app: &App,
    store: &Arc<Store>,
    token: &str,
    engine: &str,
    request: &Request,
) -> Result<(Registration, Event, activity::Capture)> {
    let event = audit(store, token, engine, request).await?;
    let registered = async {
        let owner = actor(store, token, request).await?;
        let capture = activity::capture(store, token, engine, request).await;
        Ok((app.jobs.register(owner, token, engine)?, capture))
    }
    .await;
    let reason = Reason::from_result(&registered);
    match registered {
        Ok((registration, capture)) => Ok((registration, event, capture)),
        Err(error) => {
            event.finish(store, reason).await?;
            Err(error)
        }
    }
}

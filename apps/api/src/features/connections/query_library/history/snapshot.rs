mod payload;
use super::super::{Arc, Error, Result, Store, preferences, read};
use super::Capture;

pub async fn capture(
    store: &Arc<Store>,
    token: &str,
    engine: &str,
    request: &read::Request,
) -> Result<Option<Capture>> {
    let read::Operation::Query { sql } = &request.operation else { return Ok(None) };
    let snapshot = store
        .authorized(token, move |db, actor| {
            let prefs = preferences::load(db, actor.id)?;
            if !prefs.enabled {
                return Ok(None);
            }
            if !actor.catalog {
                return Err(Error::Forbidden);
            }
            Ok(Some((actor.id, prefs.epoch)))
        })
        .await?;
    let Some((owner, epoch)) = snapshot else { return Ok(None) };
    let payload = payload::build(engine, request, sql)?;
    Ok(Some(Capture { owner, epoch, payload }))
}

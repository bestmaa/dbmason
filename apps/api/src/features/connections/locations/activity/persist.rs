use super::super::{Arc, Error, Result, Store, preferences, rows};
use super::Capture;
use std::time::{SystemTime, UNIX_EPOCH};

pub async fn record(store: &Arc<Store>, token: &str, capture: Capture) -> Result<()> {
    store
        .authorized(token, move |db, actor| {
            if !actor.catalog
                || actor.id != capture.owner
                || preferences::epoch(db, actor.id)? != capture.epoch
            {
                return Ok(());
            }
            capture.location.live(db, Some(&capture.engine))?;
            rows::prune_stale(db, actor.id)?;
            let elapsed = SystemTime::now().duration_since(UNIX_EPOCH).map_err(|_| Error::Store)?;
            let now = i64::try_from(elapsed.as_millis()).map_err(|_| Error::Store)?;
            rows::record_recent(db, actor.id, &capture.location, now)
        })
        .await
}

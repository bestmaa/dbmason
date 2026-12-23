use super::super::{Arc, Kind, Result, Store, Vault, item, now, preferences, random_id};
use super::Capture;

pub async fn record(store: &Arc<Store>, token: &str, capture: Capture) -> Result<()> {
    store
        .authorized(token, move |db, actor| {
            if !actor.catalog || actor.id != capture.owner {
                return Ok(());
            }
            let prefs = preferences::load(db, actor.id)?;
            if !prefs.enabled || prefs.epoch != capture.epoch {
                return Ok(());
            }
            capture.payload.target.live(db)?;
            let now = now(db)?;
            item::prune(db, actor.id, now)?;
            item::trim_history(db, actor.id)?;
            let expiry = now + i64::from(prefs.retention_days) * 86400;
            let mut row = item::Record::new(random_id()?, now, Some(expiry));
            row.envelope =
                Vault::load()?.seal(actor.id, Kind::History, &row.id, row.version, &capture.payload)?;
            item::insert(db, actor.id, Kind::History, &row)
        })
        .await
}

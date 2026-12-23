use super::super::{Arc, Error, Result, Store, preferences, read};
use super::{Capture, Location};

pub async fn capture(
    store: &Arc<Store>,
    token: &str,
    engine: &str,
    request: &read::Request,
) -> Result<Option<Capture>> {
    let location = Location { connection: request.connection.clone(), database: request.database.clone() };
    let engine = engine.to_owned();
    store
        .authorized(token, move |db, actor| {
            if !actor.catalog {
                return Err(Error::Forbidden);
            }
            location.live(db, Some(&engine))?;
            let epoch = preferences::epoch(db, actor.id)?;
            Ok(Some(Capture { owner: actor.id, epoch, location, engine }))
        })
        .await
}

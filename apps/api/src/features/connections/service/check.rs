use super::super::{Arc, Error, Reference, Result, Store, Value, json, probe, storage};

pub async fn run(store: &Arc<Store>, token: &str, reference: Reference, list: bool) -> Result<Value> {
    let snapshot = reference.clone();
    let (engine, secret) = store
        .authorized(token, move |db, actor| {
            if !actor.catalog || (list && !actor.manage) {
                return Err(Error::Forbidden);
            }
            let row = storage::load(db, &snapshot)?;
            let secret = row.open()?;
            Ok((row.profile.engine, secret))
        })
        .await?;
    let names = probe::verify(&engine, &secret, list).await?;
    store
        .authorized(token, move |db, actor| {
            if !actor.catalog || (list && !actor.manage) {
                return Err(Error::Forbidden);
            }
            storage::load(db, &reference)?;
            if list { Ok(json!({"principals":names})) } else { Ok(json!({"verified":true})) }
        })
        .await
}

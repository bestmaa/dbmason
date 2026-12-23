mod identifier;
mod prepare;
use super::{Arc, Error, Result, Store, Value, json, model::Edit, probe, storage};

pub async fn apply(store: &Arc<Store>, token: &str, edit: Edit) -> Result<Value> {
    let manage = edit.previous.is_some() || edit.profile.external.is_some();
    let (previous, row, secret) = store
        .authorized(token, move |db, actor| {
            if !actor.catalog || (manage && !actor.manage) {
                return Err(Error::Forbidden);
            }
            edit.validate()?;
            prepare::build(db, edit)
        })
        .await?;
    probe::verify(&row.profile.engine, &secret, false).await?;
    store
        .authorized(token, move |db, actor| {
            if !actor.catalog || (manage && !actor.manage) {
                return Err(Error::Forbidden);
            }
            let saved = storage::persist(db, actor.id, previous.as_ref(), row, secret)?;
            let connection = saved.view(actor.manage, actor.catalog)?;
            Ok(json!({"connection":connection}))
        })
        .await
}

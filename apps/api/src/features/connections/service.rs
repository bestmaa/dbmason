mod activity;
mod check;
mod privileges;
use super::{Arc, Command, Error, Result, Store, Value, json, save, storage};

pub(super) async fn dispatch(store: &Arc<Store>, token: &str, command: Command) -> Result<Value> {
    match command {
        Command::Lifecycle(req) => super::lifecycle::execute(store, token, *req).await,
        Command::Privileges(req) => privileges::run(store, token, *req, None).await,
        Command::Matrix(r) => privileges::matrix::run(store, token, *r).await,
        Command::CheckAction(r) => privileges::run(store, token, r.target, Some(r.operation)).await,
        Command::List => {
            store.authorized(token, |db, actor| storage::list(db, actor.manage, actor.catalog)).await
        }
        Command::Remove(reference) => {
            store
                .authorized(token, move |db, actor| {
                    actor.manage.then_some(()).ok_or(Error::Forbidden)?;
                    storage::remove(db, &reference)?;
                    Ok(json!({"deleted":true,"remoteServerChanged":false}))
                })
                .await
        }
        Command::Save(edit) => save::apply(store, token, *edit).await,
        Command::Activity(reference) => activity::run(store, token, reference).await,
        Command::Check(reference) => check::run(store, token, reference, false).await,
        Command::Principals(reference) => check::run(store, token, reference, true).await,
    }
}

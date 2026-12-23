mod mutate;
use super::{Arc, Command, Error, Result, Store, Value, rows};

pub async fn execute(store: &Arc<Store>, token: &str, command: Command) -> Result<Value> {
    store
        .authorized(token, move |db, actor| {
            if !actor.catalog {
                return Err(Error::Forbidden);
            }
            rows::prune_stale(db, actor.id)?;
            match command {
                Command::List {} => Ok(rows::list(db, actor.id)),
                command => mutate::run(db, actor.id, command),
            }
        })
        .await?
}

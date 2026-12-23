mod mutate;
use super::{Arc, Command, Error, Result, Store, Value, item, now, preferences};

pub async fn execute(store: &Arc<Store>, token: &str, command: Command) -> Result<Value> {
    command.validate()?;
    store
        .authorized(token, move |db, actor| {
            let now = now(db)?;
            item::prune(db, actor.id, now)?;
            let result = match command {
                Command::List { kind, offset } => actor
                    .catalog
                    .then_some(())
                    .ok_or(Error::Forbidden)
                    .and_then(|()| item::list(db, actor.id, kind, offset)),
                Command::Open { kind, id } => actor
                    .catalog
                    .then_some(())
                    .ok_or(Error::Forbidden)
                    .and_then(|()| item::open(db, actor.id, kind, &id)),
                Command::Settings => preferences::settings(db, actor.id),
                command => return mutate::run(db, actor.id, actor.catalog, now, command),
            };
            Ok(result)
        })
        .await?
}

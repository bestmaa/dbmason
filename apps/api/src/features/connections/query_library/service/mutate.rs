mod save;
use super::super::{Command, Connection, Error, Result, Value, item, preferences};
use crate::shared::identity::Event;

pub fn run(db: &Connection, owner: i64, catalog: bool, now: i64, command: Command) -> Result<Result<Value>> {
    match command {
        Command::Save(save) => save::run(db, owner, catalog, now, save),
        Command::Delete { kind, id, version } => {
            Event::new("queryLibrary.delete", &id, "control")?
                .local(db, owner, || item::delete(db, owner, kind, &id, version))
        }
        Command::SetHistory { enabled, retention_days } => {
            Event::new("queryLibrary.setHistory", "history", "control")?.local(db, owner, || {
                if enabled && !catalog {
                    return Err(Error::Forbidden);
                }
                preferences::set(db, owner, enabled, retention_days, now)
            })
        }
        Command::ClearHistory => {
            Event::new("queryLibrary.clearHistory", "history", "control")?
                .local(db, owner, || preferences::clear(db, owner))
        }
        _ => Err(Error::Invalid),
    }
}

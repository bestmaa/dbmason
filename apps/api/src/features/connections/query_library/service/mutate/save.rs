use super::super::super::{Connection, Error, Result, Save, Value, item, random_id};
use crate::shared::identity::Event;

pub(super) fn run(db: &Connection, owner: i64, catalog: bool, now: i64, save: Save) -> Result<Result<Value>> {
    let id = match &save.previous {
        Some(previous) => previous.id.clone(),
        None => random_id()?,
    };
    Event::new("queryLibrary.save", &id, "control")?.local(db, owner, || {
        if !catalog {
            return Err(Error::Forbidden);
        }
        item::save(db, owner, id, save, now)
    })
}

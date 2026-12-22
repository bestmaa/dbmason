mod access;
mod challenge;
mod confirm;
mod disable;
mod enroll;
mod members;
pub mod owner;
mod sessions;
use super::{Action, Error, Reply, Result, Vault, policy::Actor};
use rusqlite::Connection;

pub fn apply(db: &Connection, vault: &Vault, who: Actor, key: &[u8; 32], action: Action) -> Result<Reply> {
    let user = who.id;
    match action {
        Action::Create(input) if who.manage => owner::create(db, vault, user, input),
        Action::Members { after } if who.manage => members::list(db, after),
        Action::Catalog if who.catalog => Ok(Reply::Data(serde_json::Value::Null)),
        Action::Access(change) if who.manage => access::save(db, vault, who, change),
        Action::Prepare { password } if !who.enrolled => challenge::prepare(db, vault, user, key, &password),
        Action::Enable(input) if !who.enrolled => {
            enroll::finish(db, vault, user, key, &input.password, &input.challenge, &input.code)
        }
        Action::Disable { password: p, code: c } if who.enrolled => disable::remove(db, vault, user, &p, &c),
        _ => Err(Error::Forbidden),
    }
}

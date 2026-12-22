mod registration;
use super::super::{Reply, Result, Vault, action::setup::NewUser, proof};
use rusqlite::Connection;
pub fn setup(db: &Connection, name: &str, email: &str, password: &str) -> Result<Reply> {
    let id = registration::insert(db, name, email, password)?;
    db.execute("INSERT INTO user_roles(user_id,position,role) VALUES(?,0,'owner')", [id])?;
    db.execute("UPDATE migration_history SET setup_completed=1 WHERE version=1", [])?;
    proof::issue(db, id)
}

pub fn create(db: &Connection, vault: &Vault, actor: i64, input: NewUser) -> Result<Reply> {
    proof::authenticate(db, vault, actor, &input.password, &input.code)?;
    let id = registration::insert(db, &input.name, &input.email, &input.initial_password)?;
    db.execute("INSERT INTO user_roles(user_id,position,role) VALUES(?,0,'viewer')", [id])?;
    Ok(Reply::Data(serde_json::json!({"saved":true})))
}

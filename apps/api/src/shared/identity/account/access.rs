use super::super::{Error, Reply, Result, action::access::Change, policy};
use rusqlite::{Connection, params};

pub fn save(db: &Connection, vault: &super::Vault, who: super::Actor, change: Change) -> Result<Reply> {
    if !change.valid() {
        return Err(Error::Invalid);
    }
    who.may_assign(db, change.id, &change.roles)?;
    super::super::proof::authenticate(db, vault, who.id, &change.password, &change.code)?;
    let Change { id, roles, suspended, .. } = change;
    if db.execute(
        "UPDATE users SET suspended_at=CASE WHEN ? THEN CURRENT_TIMESTAMP END,
                updated_at=CURRENT_TIMESTAMP WHERE id=?",
        params![suspended, id],
    )? != 1
    {
        return Err(Error::Invalid);
    }
    db.execute("DELETE FROM user_roles WHERE user_id=?", [id])?;
    for (i, role) in roles.iter().enumerate() {
        db.execute(
            "INSERT INTO user_roles(user_id,position,role) VALUES(?,?,?)",
            params![id, i as i64, role],
        )?;
    }
    policy::require_owner(db)?;
    super::sessions::revoke(db, id)?;
    if who.id == id { Ok(Reply::Clear) } else { Ok(Reply::Data(serde_json::json!({"saved":true}))) }
}

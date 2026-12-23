mod actor;
use super::{Error, Result};
pub use actor::{Actor, known};
use rusqlite::{Connection, OptionalExtension};
pub fn resolve(db: &Connection, digest: &[u8; 32]) -> Result<Option<Actor>> {
    let found = db
        .query_row(
            "SELECT u.id,u.name,u.two_factor_enabled FROM sessions s
        JOIN users u ON u.id=s.user_id WHERE s.token_digest=? AND s.expires_at>unixepoch()
        AND u.suspended_at IS NULL",
            [digest],
            |row| Ok((row.get::<_, i64>(0)?, row.get(1)?, row.get(2)?)),
        )
        .optional()?;
    let Some((id, name, enrolled)) = found else { return Ok(None) };
    let roles = db
        .prepare("SELECT role FROM user_roles WHERE user_id=? ORDER BY position")?
        .query_map([id], |row| row.get::<_, String>(0))?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    if roles.is_empty() || roles.iter().any(|role| !known(role)) {
        return Err(Error::Forbidden);
    }
    let manage = roles.iter().any(|role| matches!(role.as_str(), "owner" | "admin"));
    let catalog = roles.iter().any(|role| matches!(role.as_str(), "owner" | "admin" | "operator"));
    Ok(Some(Actor { id, name, roles, enrolled, catalog, manage, can_export: manage }))
}
mod owner;
pub use owner::require_owner;

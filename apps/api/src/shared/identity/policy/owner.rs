use super::{Connection, Error, Result};
pub fn require_owner(db: &Connection) -> Result<()> {
    let active: bool = db.query_row(
        "SELECT EXISTS(SELECT 1 FROM users u JOIN user_roles r ON r.user_id=u.id
        WHERE r.role='owner' AND u.suspended_at IS NULL)",
        [],
        |row| row.get(0),
    )?;
    if !active {
        return Err(Error::Conflict);
    }
    Ok(())
}

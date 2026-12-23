use super::super::{Preflight, bootstrap, fresh, policy};
use super::{Connection, Result, Vault};

pub fn prepare(db: &Connection, vault: &Vault, preflight: Preflight) -> Result<Option<[u8; 32]>> {
    preflight(db)?;
    let setup = if fresh(db)? {
        Some(bootstrap::setup_key()?)
    } else {
        policy::require_owner(db)?;
        vault.verify_enrollment(db)?;
        None
    };
    db.execute("DELETE FROM query_items WHERE expires_at<=unixepoch()", [])?;
    Ok(setup)
}

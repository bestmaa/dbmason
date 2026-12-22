use super::{Connection, Error, Reference, Result, load};
pub fn remove(db: &Connection, reference: &Reference) -> Result<()> {
    load(db, reference)?;
    if db.execute("DELETE FROM connections WHERE public_id=?", [&reference.id])? != 1 {
        return Err(Error::Conflict);
    }
    Ok(())
}

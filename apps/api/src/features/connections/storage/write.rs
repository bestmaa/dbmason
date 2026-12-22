mod delete;
pub use delete::remove;
mod insert;
mod update;
use super::{Connection, Error, Record, Reference, Result, Secret, load, vault};
use rusqlite::params;
pub fn persist(
    db: &Connection,
    actor: i64,
    previous: Option<&Reference>,
    mut row: Record,
    secret: Secret,
) -> Result<Record> {
    row.envelope = vault::seal(&row.id, &secret)?;
    if let Some(reference) = previous {
        load(db, reference)?;
        update::apply(db, &row)?;
        let sql = "UPDATE credential_envelopes SET envelope=? WHERE public_id=?";
        if db.execute(sql, params![row.envelope, row.id])? != 1 {
            return Err(Error::Conflict);
        }
    } else {
        insert::apply(db, actor, &row)?;
        let sql = "INSERT INTO credential_envelopes(public_id,envelope) VALUES (?,?)";
        db.execute(sql, params![row.id, row.envelope])?;
    }
    Ok(row)
}

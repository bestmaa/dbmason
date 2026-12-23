use super::{Connection, Result, row};
pub fn preflight(db: &Connection) -> Result<()> {
    let query = "SELECT c.*,e.envelope FROM connections c FULL JOIN credential_envelopes e USING(public_id)";
    let mut statement = db.prepare(query)?;
    for record in statement.query_map([], row::parse)? {
        record?.open()?;
    }
    Ok(())
}

use super::{Connection, Error, Record, Result, params};
pub fn apply(db: &Connection, row: &Record) -> Result<()> {
    let p = &row.profile;
    let t = &p.target;
    let e = p.external.as_ref();
    let sql = "UPDATE connections SET name=?,host=?,port=?,maintenance_database=?,username=?,ssl_mode=?,
         external_host=?,external_port=?,external_ssl_mode=?,updated_at=CURRENT_TIMESTAMP WHERE public_id=?";
    let changed = db.execute(
        sql,
        params![
            p.name,
            t.host,
            t.port,
            t.database,
            t.username,
            t.ssl_mode,
            e.map(|v| &v.host),
            e.map(|v| v.port),
            e.map(|v| &v.ssl_mode),
            row.id
        ],
    )?;
    if changed != 1 {
        return Err(Error::Conflict);
    }
    Ok(())
}

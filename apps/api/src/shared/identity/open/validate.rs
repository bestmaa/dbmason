use super::{Connection, Error, Result};
fn objects(db: &Connection) -> Result<Vec<String>> {
    let sql = "SELECT replace(sql,char(13)||char(10),char(10)) FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%' ORDER BY type,name";
    let mut q = db.prepare(sql)?;
    Ok(q.query_map([], |row| row.get(0))?.collect::<rusqlite::Result<_>>()?)
}
pub fn schema(db: &Connection) -> Result<()> {
    if db.query_row("PRAGMA application_id", [], |r| r.get::<_, i64>(0))? != 1145195859
        || db.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))? != 3
    {
        return Err(Error::Store);
    }
    let reference = Connection::open_in_memory()?;
    reference.execute_batch(super::init::SCHEMA)?;
    let history = "SELECT 1 FROM migration_history WHERE version=1 AND
        (source_revision='fresh' AND (setup_completed=1 OR NOT EXISTS(SELECT 1 FROM users))
        OR setup_completed=1 AND source_revision IN ('20260720_095859_initial',
         '20260728_115052_add_two_factor_auth','20260728_173241_add_external_connection_endpoint',
         '20261222_201624_add_password_request_timestamp'))";
    if objects(db)? != objects(&reference)?
        || db.query_row("PRAGMA quick_check", [], |r| r.get::<_, String>(0))? != "ok"
        || db.prepare("PRAGMA foreign_key_check")?.exists([])?
        || !db.prepare(history)?.exists([])?
    {
        return Err(Error::Store);
    }
    Ok(())
}

use super::{Connection, Record, Result, params};
pub fn apply(db: &Connection, actor: i64, row: &Record) -> Result<()> {
    let p = &row.profile;
    let t = &p.target;
    let e = p.external.as_ref();
    let sql = "INSERT INTO connections
        (public_id,name,engine,host,port,maintenance_database,username,ssl_mode,
         external_host,external_port,external_ssl_mode,created_by_id,created_at,updated_at)
         VALUES(?,?,?,?,?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)";
    db.execute(
        sql,
        params![
            row.id,
            p.name,
            p.engine,
            t.host,
            t.port,
            t.database,
            t.username,
            t.ssl_mode,
            e.map(|v| &v.host),
            e.map(|v| v.port),
            e.map(|v| &v.ssl_mode),
            actor
        ],
    )?;
    Ok(())
}

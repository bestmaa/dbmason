use super::super::{Destination, Endpoint, Profile, Record};
use rusqlite::{Result, Row};
pub fn parse(row: &Row<'_>) -> Result<Record> {
    let external = match row.get::<_, Option<String>>("external_host")? {
        None => None,
        Some(host) => {
            Some(Endpoint { host, port: row.get("external_port")?, ssl_mode: row.get("external_ssl_mode")? })
        }
    };
    let target = Destination {
        host: row.get("host")?,
        port: row.get("port")?,
        username: row.get("username")?,
        database: row.get("maintenance_database")?,
        ssl_mode: row.get("ssl_mode")?,
    };
    let profile = Profile { name: row.get("name")?, engine: row.get("engine")?, target, external };
    Ok(Record { id: row.get("public_id")?, profile, envelope: row.get("envelope")? })
}

use super::{Profile, Value, json, plan};
use openssl::sha::sha256;
use rusqlite::Row;
pub fn make(engine: &str, key: String, kind: String, name: String, stamp: Value) -> Profile {
    let rights = plan::rights(engine, &kind);
    let data = json!([1, engine, key, name, kind, rights, stamp]);
    let revision = sha256(data.to_string().as_bytes()).iter().map(|b| format!("{b:02x}")).collect();
    Profile { key, name, kind, revision, rights }
}
pub fn stored(r: &Row<'_>, engine: &str) -> rusqlite::Result<Profile> {
    let key = format!("saved-{}", r.get::<_, i64>(0)?);
    let text = |i: usize| r.get::<_, String>(i);
    let stamp = json!([text(3)?, text(4)?, r.get::<_, i64>(5)?, text(6)?, text(7)?]);
    Ok(make(engine, key, text(2)?, text(1)?, stamp))
}

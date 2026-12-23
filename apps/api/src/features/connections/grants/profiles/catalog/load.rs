use super::{Connection, Profile, Result, Value, entries};
pub fn rows(db: &Connection, engine: &str) -> Result<Vec<Profile>> {
    let mut rows = Vec::new();
    for (kind, name) in
        [("runtime", "Runtime"), ("migration", "Migration"), ("maintainer", "Schema maintainer")]
    {
        rows.push(entries::make(engine, kind.into(), kind.into(), name.into(), Value::Null));
    }
    let mut s = db.prepare(
        "SELECT id,name,level,code,description,built_in,created_at,updated_at
 FROM access_profiles WHERE engine=?1 ORDER BY id LIMIT 65",
    )?;
    let saved = s.query_map([engine], |r| entries::stored(r, engine))?;
    for row in saved {
        rows.push(row?);
    }
    Ok(rows)
}

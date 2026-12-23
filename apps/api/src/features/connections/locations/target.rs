mod live;
use super::{Error, Reference, Result, read};

#[derive(Clone, serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Location {
    pub connection: Reference,
    pub database: String,
}

impl Location {
    pub fn validate(&self) -> Result<()> {
        let id = &self.connection.id;
        let rev = &self.connection.revision;
        if id.trim().is_empty()
            || id.encode_utf16().count() > 128
            || id.contains('\0')
            || rev.len() != 64
            || !rev.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
            || !read::object_name(&self.database, false)
        {
            return Err(Error::Invalid);
        }
        Ok(())
    }

    pub fn key(&self, owner: i64) -> (i64, &str, &str, &str) {
        (owner, &self.connection.id, &self.connection.revision, &self.database)
    }
}

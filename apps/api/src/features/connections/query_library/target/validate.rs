use super::{Error, Result, Target, read};

impl Target {
    pub fn validate(&self) -> Result<()> {
        let id = &self.connection.id;
        let revision = &self.connection.revision;
        if id.trim().is_empty()
            || id.encode_utf16().count() > 128
            || id.contains('\0')
            || self.database.encode_utf16().count() > 64
            || revision.len() != 64
            || !revision.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
        {
            return Err(Error::Invalid);
        }
        read::validate_target(&self.engine, &self.database, &self.user, self.host.as_deref())
    }
}

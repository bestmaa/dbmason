use super::{Connection, Error, Result, Target, storage};

impl Target {
    pub fn live(&self, db: &Connection) -> Result<()> {
        let record = storage::load(db, &self.connection)?;
        if record.profile.engine != self.engine || record.profile.target.username == self.user {
            return Err(Error::Forbidden);
        }
        Ok(())
    }

    pub fn requires_retarget(&self, db: &Connection) -> Result<bool> {
        match self.live(db) {
            Ok(()) => Ok(false),
            Err(Error::Conflict | Error::Forbidden) => Ok(true),
            Err(error) => Err(error),
        }
    }
}

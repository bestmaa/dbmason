use super::super::{Connection, storage};
use super::{Error, Location, Result, read};

impl Location {
    pub fn live(&self, db: &Connection, expected_engine: Option<&str>) -> Result<()> {
        self.validate()?;
        let record = storage::load(db, &self.connection)?;
        let engine = record.profile.engine.as_str();
        if !matches!(engine, "postgresql" | "mysql")
            || expected_engine.is_some_and(|expected| expected != engine)
        {
            return Err(Error::Forbidden);
        }
        let pg = engine == "postgresql";
        if !read::object_name(&self.database, pg) {
            return Err(Error::Invalid);
        }
        let db = self.database.to_ascii_lowercase();
        if (pg && matches!(db.as_str(), "postgres" | "template0" | "template1"))
            || (!pg && matches!(db.as_str(), "mysql" | "sys" | "information_schema" | "performance_schema"))
        {
            return Err(Error::Forbidden);
        }
        Ok(())
    }
}

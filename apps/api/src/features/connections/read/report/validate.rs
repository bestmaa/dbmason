mod limits;
use super::{Error, Report, Result};

impl Report {
    pub fn validate(&self, pg: bool) -> Result<()> {
        let count = self.sources.len();
        limits::check(self)?;
        for source in &self.sources {
            source.validate(pg)?;
        }
        for (index, join) in self.joins.iter().enumerate() {
            join.validate(pg, count, index + 1)?;
        }
        for (index, field) in self.fields.iter().enumerate() {
            field.field.validate(pg, count)?;
            if self.fields[..index].contains(field) {
                return Err(Error::Invalid);
            }
        }
        for filter in &self.filters {
            filter.field.validate(pg, count)?;
            filter.validate()?;
        }
        Ok(())
    }
}

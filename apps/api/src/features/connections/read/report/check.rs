mod kind;
use super::{Error, Report, ReportJoin, Result, browse::Column};

impl Report {
    pub fn check(&self, columns: &[Vec<Column>]) -> Result<()> {
        if columns.len() != self.sources.len() {
            return Err(Error::Forbidden);
        }
        for join in &self.joins {
            ReportJoin::check(self.kind(&join.left, columns)?, self.kind(&join.right, columns)?)?;
        }
        for field in &self.fields {
            field.check(self.kind(&field.field, columns)?)?;
        }
        for filter in &self.filters {
            filter.checked(self.kind(&filter.field, columns)?)?;
        }
        Ok(())
    }
}

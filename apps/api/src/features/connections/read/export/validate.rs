mod page;
use super::{Error, Export, Operation, Result};

impl Export {
    pub fn validate(&self, pg: bool) -> Result<()> {
        if !(1..=200).contains(&self.max_rows) || !(1024..=1_048_576).contains(&self.max_bytes) {
            return Err(Error::Invalid);
        }
        match self.operation() {
            Operation::Page(source) if source.limit == self.max_rows => page::check(source, None, pg),
            Operation::Search { page: source, criteria } if source.limit == self.max_rows => {
                page::check(source, Some(criteria), pg)
            }
            Operation::Report(report) if report.limit == self.max_rows => report.validate(pg),
            _ => Err(Error::Invalid),
        }
    }
}

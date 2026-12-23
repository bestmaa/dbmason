mod page;
mod report;
use super::{Export, Operation, json};

impl Export {
    pub fn scope(&self) -> String {
        let source = match self.operation() {
            Operation::Page(page) => page::scope(page, None),
            Operation::Search { page, criteria } => page::scope(page, Some(criteria)),
            Operation::Report(report) => report::scope(report),
            _ => json!({"kind":"unsupported"}),
        };
        json!({"format":self.format,"maxRows":self.max_rows,"maxBytes":self.max_bytes,"source":source})
            .to_string()
    }
}

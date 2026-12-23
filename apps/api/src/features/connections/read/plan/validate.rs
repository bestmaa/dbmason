mod operation;
use super::{Operation, Plan, Request, Result};
impl Plan {
    pub fn from_request(r: &Request, pg: bool) -> Result<Option<Self>> {
        let operation = match &r.operation {
            Operation::Export(export) => {
                export.validate(pg)?;
                export.operation()
            }
            operation => operation,
        };
        operation::compile(operation, &r.database, pg)
    }
}

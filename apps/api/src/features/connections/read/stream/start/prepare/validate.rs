use super::super::super::{Error, Operation, Request, Result};

pub fn query(request: &Request, engine: &str) -> Result<()> {
    request.validate(engine)?;
    match &request.operation {
        Operation::Query { .. } => Ok(()),
        Operation::Report(report) => report.validate(engine == "postgresql"),
        Operation::Export(export) => export.validate(engine == "postgresql"),
        _ => Err(Error::Invalid),
    }
}

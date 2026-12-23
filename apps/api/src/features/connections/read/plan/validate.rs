use super::{Operation, Plan, Request, Result};
impl Plan {
    pub fn from_request(r: &Request, pg: bool) -> Result<Option<Self>> {
        let plan = match &r.operation {
            Operation::Confirm(record) => Self::record(record, pg)?,
            Operation::Related { schema, table, relation, offset } => {
                Self::related(schema, table, relation, *offset)?
            }
            Operation::Inspect { schema, table }
            | Operation::Structure { schema, table }
            | Operation::Relationships { schema, table } => Self::new(schema.clone(), table.clone()),
            Operation::Explore(page) => return page.validate(pg).map(|()| None),
            Operation::Search { page, criteria } => Self::search(page, criteria, pg)?,
            Operation::Page(page) => Self::page(page, pg)?,
            Operation::Cell(cell) => Self::cell(cell, pg)?,
            Operation::Catalog {} => return Ok(None),
            Operation::Completion(c) => return c.validate(pg, &r.database).map(|()| None),
            Operation::Rows { schema, table, limit, offset } => Self::rows(schema, table, *limit, *offset),
            Operation::Query { sql } => Self::parse(sql, if pg { "public" } else { &r.database })?,
            Operation::Report(report) => return report.validate(pg).map(|()| None),
            Operation::ReportFields(source) => return source.validate(pg).map(|()| None),
        };
        super::scope::check(&plan, pg, &r.database)?;
        Ok(Some(plan))
    }
}

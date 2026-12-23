use super::super::{Error, Operation, Plan, Result, scope};

pub(super) fn compile(operation: &Operation, database: &str, pg: bool) -> Result<Option<Plan>> {
    let plan = match operation {
        Operation::Confirm(record) => Plan::record(record, pg)?,
        Operation::Related { schema, table, relation, offset } => {
            Plan::related(schema, table, relation, *offset)?
        }
        Operation::Inspect { schema, table }
        | Operation::Structure { schema, table }
        | Operation::Relationships { schema, table } => Plan::new(schema.clone(), table.clone()),
        Operation::Explore(page) => return page.validate(pg).map(|()| None),
        Operation::Search { page, criteria } => Plan::search(page, criteria, pg)?,
        Operation::Page(page) => Plan::page(page, pg)?,
        Operation::Cell(cell) => Plan::cell(cell, pg)?,
        Operation::Catalog {} => return Ok(None),
        Operation::Completion(c) => return c.validate(pg, database).map(|()| None),
        Operation::Rows { schema, table, limit, offset } => Plan::rows(schema, table, *limit, *offset),
        Operation::Query { sql } => Plan::parse(sql, if pg { "public" } else { database })?,
        Operation::Report(report) => return report.validate(pg).map(|()| None),
        Operation::ReportFields(source) => return source.validate(pg).map(|()| None),
        Operation::Export(_) => return Err(Error::Invalid),
    };
    scope::check(&plan, pg, database)?;
    Ok(Some(plan))
}

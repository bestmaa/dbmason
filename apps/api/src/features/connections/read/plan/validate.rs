use super::{Operation, Plan, Request, Result};
impl Plan {
    pub fn from_request(r: &Request, pg: bool) -> Result<Option<Self>> {
        let plan = match &r.operation {
            Operation::Structure { schema, table } | Operation::Relationships { schema, table } => {
                Self::new(schema.clone(), table.clone())
            }
            Operation::Explore(page) => {
                page.validate(pg)?;
                return Ok(None);
            }
            Operation::Search { page, criteria } => Self::search(page, criteria, pg)?,
            Operation::Page(page) => Self::page(page, pg)?,
            Operation::Cell(cell) => Self::cell(cell, pg)?,
            Operation::Catalog {} => return Ok(None),
            Operation::Rows { schema, table, limit, offset } => {
                let mut plan = Self::new(schema.clone(), table.clone());
                plan.limit = *limit;
                plan.offset = *offset;
                plan
            }
            Operation::Query { sql } => Self::parse(sql, if pg { "public" } else { &r.database })?,
        };
        super::scope::check(&plan, pg, &r.database)?;
        Ok(Some(plan))
    }
}

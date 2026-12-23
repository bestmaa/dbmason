use super::super::{Error, Plan, Result, browse::Criteria, report::ReportSource};
use crate::features::connections::read::{input::window::Page, plan::check_scope};

pub(super) fn check(page: &Page, criteria: Option<&Criteria>, pg: bool) -> Result<()> {
    if page.columns.is_empty() {
        return Err(Error::Invalid);
    }
    ReportSource { schema: page.schema.clone(), table: page.table.clone() }.validate(pg)?;
    let plan = if let Some(criteria) = criteria {
        if !page.columns.iter().all(|id| field_id(id))
            || !criteria.filters.iter().all(|f| field_id(&f.field))
            || !criteria.sort.iter().all(|s| field_id(&s.field))
        {
            return Err(Error::Invalid);
        }
        Plan::search(page, criteria, pg)?
    } else {
        if page.columns.iter().any(|name| !Plan::publishable(name)) {
            return Err(Error::Forbidden);
        }
        Plan::page(page, pg)?
    };
    check_scope(&plan, pg, &page.schema)
}

fn field_id(value: &str) -> bool {
    value.len() == 32 && value.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
}

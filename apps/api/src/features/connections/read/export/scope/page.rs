use super::super::super::input::window::Page;
use super::super::{Value, browse::Criteria, json};

pub fn scope(page: &Page, criteria: Option<&Criteria>) -> Value {
    let mut source = json!({"kind":if criteria.is_some() {"search"} else {"page"}, "schema":page.schema,
        "table":page.table, "columns":page.columns, "offset":page.offset, "limit":page.limit,
        "describe":page.describe});
    if let Some(criteria) = criteria {
        let filters = criteria
            .filters
            .iter()
            .map(|filter| json!({"field":filter.field,"op":filter.op}))
            .collect::<Vec<_>>();
        let sort = criteria
            .sort
            .iter()
            .map(|sort| json!({"field":sort.field,"direction":sort.direction}))
            .collect::<Vec<_>>();
        source["filters"] = json!(filters);
        source["sort"] = json!(sort);
        source["cursorFields"] = json!(criteria.after.len());
    }
    source
}

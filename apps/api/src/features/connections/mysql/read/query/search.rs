mod term;
use super::{Search, quote};
pub fn append(sql: &mut String, s: &Search, args: &mut Vec<String>) {
    let mut bind = |t| term::render(t, args);
    let mut conditions = s.filters.iter().map(&mut bind).collect::<Vec<_>>();
    if !s.steps.is_empty() {
        let mut branches = vec![];
        for step in &s.steps {
            let terms = step.iter().map(&mut bind).collect::<Vec<_>>();
            branches.push(format!("({})", terms.join(" AND ")));
        }
        conditions.push(format!("({})", branches.join(" OR ")));
    }
    if !conditions.is_empty() {
        sql.push_str(&format!(" WHERE {}", conditions.join(" AND ")));
    }
    let mut order = Vec::new();
    for (field, desc) in &s.order {
        let name = quote(&field.name);
        let dir = if *desc { "DESC" } else { "ASC" };
        order.push(format!("({name} IS NULL),{name} {dir}"));
    }
    if !order.is_empty() {
        sql.push_str(&format!(" ORDER BY {}", order.join(",")))
    }
}

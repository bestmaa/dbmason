use super::{Plan, quote};
pub fn append(sql: &mut String, p: &Plan, key: Option<&str>, args: &mut Vec<String>) {
    if let Some((column, value)) = &p.filter {
        args.push(value.to_string());
        sql.push_str(&format!(" WHERE {} = CAST(? AS SIGNED)", quote(column)));
    }
    if let Some((column, desc)) = &p.order {
        sql.push_str(&format!(" ORDER BY {} {}", quote(column), if *desc { "DESC" } else { "ASC" }));
    } else if let Some(pk) = key {
        sql.push_str(&format!(" ORDER BY {}", quote(pk)))
    }
}

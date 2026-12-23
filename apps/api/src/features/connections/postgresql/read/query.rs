use super::Plan;
pub fn quote(name: &str) -> String {
    format!("\"{}\"", name.replace('"', "\"\""))
}
pub fn build(p: &Plan, table: &str, names: &[String], key: Option<&str>) -> String {
    let start = p.window.start() + 1;
    let length = p.window.cap() + 1;
    let projection = names
        .iter()
        .map(|n| format!("pg_catalog.substr({}::text,{start},{length})", quote(n)))
        .collect::<Vec<_>>()
        .join(",");
    let mut sql = format!("SELECT {projection} FROM ONLY {table}");
    if let Some((column, value)) = &p.filter {
        sql.push_str(&format!(" WHERE {} = {value}", quote(column)));
    }
    if let Some((column, desc)) = &p.order {
        sql.push_str(&format!(" ORDER BY {} {}", quote(column), if *desc { "DESC" } else { "ASC" }));
    } else if let Some(pk) = key {
        sql.push_str(&format!(" ORDER BY {}", quote(pk)))
    }
    sql.push_str(" LIMIT $1 OFFSET $2");
    sql
}

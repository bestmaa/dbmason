use super::Plan;
pub fn quote(name: &str) -> String {
    format!("`{}`", name.replace('`', "``"))
}
pub fn build(p: &Plan, names: &[String], key: Option<&str>) -> String {
    let start = p.window.start() + 1;
    let length = p.window.cap() + 1;
    let projection = names
        .iter()
        .map(|n| format!("SUBSTRING(CAST({} AS CHAR CHARACTER SET utf8mb4),{start},{length})", quote(n)))
        .collect::<Vec<_>>()
        .join(",");
    let mut sql = format!("SELECT {projection} FROM {}.{}", quote(&p.schema), quote(&p.table));
    if let Some((column, value)) = &p.filter {
        sql.push_str(&format!(" WHERE {} = {value}", quote(column)));
    }
    if let Some((column, desc)) = &p.order {
        sql.push_str(&format!(" ORDER BY {} {}", quote(column), if *desc { "DESC" } else { "ASC" }));
    } else if let Some(pk) = key {
        sql.push_str(&format!(" ORDER BY {}", quote(pk)))
    }
    sql.push_str(" LIMIT ? OFFSET ?");
    sql
}

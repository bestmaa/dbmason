use super::Plan;
pub fn quote(name: &str) -> String {
    format!("\"{}\"", name.replace('"', "\"\""))
}
pub fn build(p: &Plan, table: &str, names: &[String]) -> String {
    let projection = names
        .iter()
        .map(|n| format!("pg_catalog.left({}::text,32769)", quote(n)))
        .collect::<Vec<_>>()
        .join(",");
    let mut sql = format!("SELECT {projection} FROM ONLY {table}");
    if let Some((column, value)) = &p.filter {
        sql.push_str(&format!(" WHERE {} = {value}", quote(column)));
    }
    if let Some((column, desc)) = &p.order {
        sql.push_str(&format!(" ORDER BY {} {}", quote(column), if *desc { "DESC" } else { "ASC" }));
    }
    sql.push_str(" LIMIT $1 OFFSET $2");
    sql
}

use super::Plan;
pub fn quote(name: &str) -> String {
    format!("`{}`", name.replace('`', "``"))
}
pub fn build(p: &Plan, names: &[String]) -> String {
    let projection = names
        .iter()
        .map(|n| format!("LEFT(CAST({} AS CHAR CHARACTER SET utf8mb4),32769)", quote(n)))
        .collect::<Vec<_>>()
        .join(",");
    let mut sql = format!("SELECT {projection} FROM {}.{}", quote(&p.schema), quote(&p.table));
    if let Some((column, value)) = &p.filter {
        sql.push_str(&format!(" WHERE {} = {value}", quote(column)));
    }
    if let Some((column, desc)) = &p.order {
        sql.push_str(&format!(" ORDER BY {} {}", quote(column), if *desc { "DESC" } else { "ASC" }));
    }
    sql.push_str(" LIMIT ? OFFSET ?");
    sql
}

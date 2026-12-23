mod legacy;
mod search;
use super::{
    Output, Plan,
    browse::{Kind, Op, Search, Term},
};
pub fn quote(name: &str) -> String {
    format!("`{}`", name.replace('`', "``"))
}
pub fn build(p: &Plan, out: &Output) -> (String, Vec<String>) {
    let names = out.names();
    let start = p.window.start() + 1;
    let length = p.window.cap() + 1;
    let projection = names
        .iter()
        .map(|n| format!("SUBSTRING(CAST({} AS CHAR CHARACTER SET utf8mb4),{start},{length})", quote(n)))
        .collect::<Vec<_>>()
        .join(",");
    let mut sql = format!("SELECT {projection} FROM {}.{}", quote(&p.schema), quote(&p.table));
    let mut args = Vec::new();
    if let Some(s) = &out.search {
        search::append(&mut sql, s, &mut args)
    } else {
        legacy::append(&mut sql, p, out.key(), &mut args)
    }
    sql.push_str(" LIMIT ? OFFSET ?");
    (sql, args)
}

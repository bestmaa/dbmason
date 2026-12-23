mod evidence;
use super::{BTreeMap, BTreeSet, Db, Error, Mysql, Request, Result, Scope, Step, Value, objects};
pub use evidence::collect;
pub fn build(r: &Request, s: &Step) -> Mysql {
    let routine = matches!(s.scope, Scope::Procedure | Scope::Function);
    Mysql {
        connection: r.connection.clone(),
        user: r.user.clone(),
        host: r.host.clone(),
        database: r.database.clone(),
        table: if routine { String::new() } else { s.object.clone() },
        column: s.column.clone(),
        routine: if routine { s.object.clone() } else { String::new() },
        routine_type: if s.scope == Scope::Function { "FUNCTION" } else { "PROCEDURE" }.into(),
    }
}
pub fn rights(data: &Value) -> Result<BTreeSet<String>> {
    let text = data.as_str().ok_or(Error::Forbidden)?;
    Ok(text.split(',').filter(|s| !s.is_empty()).map(str::to_string).collect())
}

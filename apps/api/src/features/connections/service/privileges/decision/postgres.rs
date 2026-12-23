mod lookup;
mod sequence;
use super::{Evidence, Operation, Value};
pub fn checks(op: Operation, report: &Value) -> Vec<Evidence> {
    use Operation::*;
    let rows = match lookup::rows(report) {
        Ok(rows) => rows,
        Err(reason) => return vec![reason],
    };
    let right = |scope, privilege| lookup::check(rows, scope, privilege);
    let mut items = vec![right("cluster", "LOGIN")];
    if matches!(op, Login) {
        return items;
    }
    items.push(right("database", "CONNECT"));
    match op {
        Connect => {}
        CreateSchema => items.push(right("database", "CREATE")),
        CreateTable => items.push(right("schema", "CREATE")),
        _ => {
            items.push(right("schema", "USAGE"));
            items.extend(op.table_right().map(|p| right("relation", p)));
            let serial = matches!(op, NextValue | InsertWithSequence);
            items.extend(serial.then(|| sequence::check(rows)));
        }
    }
    items
}

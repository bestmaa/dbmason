mod check;
mod mysql;
mod postgres;
use super::{Operation, Privileges, Value, json};
use check::Evidence;
pub use check::observed;
pub fn identity(req: &Privileges) -> Value {
    match req {
        Privileges::Postgres(t) => json!({"user":t.role,"host":null}),
        Privileges::Mysql(t) => json!({"user":t.user,"host":t.host}),
    }
}
pub fn cell(req: &Privileges, op: Operation, report: &Value) -> Value {
    let items = match req {
        Privileges::Postgres(_) => postgres::checks(op, report),
        Privileges::Mysql(_) => mysql::checks(op, report),
    };
    check::render(op, items)
}
pub fn project(req: &Privileges, op: Option<Operation>, mut report: Value, manage: bool) -> Value {
    if let Some(op) = op {
        return check::single(cell(req, op, &report), identity(req), manage);
    }
    if let Some(objects) = report.get_mut("objects").and_then(Value::as_object_mut) {
        objects.remove("visibleTable");
    }
    report
}

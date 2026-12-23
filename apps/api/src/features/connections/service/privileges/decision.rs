mod check;
mod mysql;
mod postgres;
use super::json;
use super::{Operation, Privileges, Value};
use check::Evidence;
pub fn evaluate(req: &Privileges, op: Operation, report: &Value, manage: bool) -> Value {
    let (identity, items) = match req {
        Privileges::Postgres(t) => (json!({"user":t.role,"host":null}), postgres::checks(op, report)),
        Privileges::Mysql(t) => (json!({"user":t.user,"host":t.host}), mysql::checks(op, report)),
    };
    check::render(identity, op, items, manage)
}
pub fn project(req: &Privileges, op: Option<Operation>, mut report: Value, manage: bool) -> Value {
    if let Some(op) = op {
        return evaluate(req, op, &report, manage);
    }
    if let Some(objects) = report.get_mut("objects").and_then(Value::as_object_mut) {
        objects.remove("visibleTable");
    }
    report
}

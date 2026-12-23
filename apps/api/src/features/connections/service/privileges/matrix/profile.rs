mod mysql;
mod postgres;
use super::{Privileges, Value};
type Summary = (&'static str, &'static str);
pub fn describe(target: &Privileges, r: &Value) -> Summary {
    if r.is_null() || r["status"] == "limit" {
        return ("Unknown", "Inspection budget exceeded. Try fewer logins or a narrower scope.");
    }
    match target {
        Privileges::Postgres(_) => postgres::describe(r),
        Privileges::Mysql(_) => mysql::describe(r),
    }
}

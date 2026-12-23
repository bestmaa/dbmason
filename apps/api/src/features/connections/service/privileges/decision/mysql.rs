mod grants;
use super::{Evidence, Operation, Value};
pub fn checks(op: Operation, report: &Value) -> Vec<Evidence> {
    if report["status"] != "observed" {
        return vec![Evidence::unknown("Account, database or grant metadata unavailable")];
    }
    let a = &report["account"];
    let eligible =
        a["locked"].as_bool().zip(a["expired"].as_bool()).map(|(locked, expired)| !locked && !expired);
    let mut items =
        vec![Evidence::new("Account unlocked and password current", eligible, "Exact user and host")];
    if matches!(op, Operation::Login) {
        return items;
    }
    let create = matches!(op, Operation::CreateTable);
    if !create && report["objects"]["visibleTable"] != true {
        items.push(Evidence::unknown("Table could not be verified"));
        return items;
    }
    if let Some(right) = op.table_right() {
        items.push(grants::check(report, right, create));
    }
    items
}

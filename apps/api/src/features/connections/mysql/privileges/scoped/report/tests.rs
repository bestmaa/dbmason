use super::{Inventory, Request, json};
#[test]
fn missing_reread_marks_even_confirmed_changes_unknown() {
    let r: Request = serde_json::from_value(json!({
    "connection":{"id":"test","revision":"one"},
    "user":"writer","host":"localhost","database":"shop",
    "steps":[{"scope":"table","operation":"grant","right":"INSERT","object":"orders","column":""}]
    }))
    .unwrap();
    let before = Inventory { identity: json!(1), stamps: vec![], rights: Default::default() };
    let report = before.report(&r, 1, None);
    assert_eq!(report["status"], "uncertain");
    assert_eq!(report["rows"][0]["outcome"], "unknown");
    assert!(report["rows"][0]["direct"].is_null());
    assert!(report["proof"].is_null());
}

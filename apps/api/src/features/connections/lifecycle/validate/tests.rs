use super::{Change, Kind};
fn login() -> Change {
    Change { kind: Kind::CreateLogin, name: "reporting".into(), host: None, owner: None, connect: vec![] }
}
#[test]
fn rejects_ambiguous_or_unbounded_names() {
    for bad in ["", "user@host", "a'b", "quoted\"", "name;", "one\ntwo", &"x".repeat(64)] {
        let change = Change { name: bad.into(), ..login() };
        assert!(change.validate("postgresql").is_err());
    }
}
#[test]
fn requires_exact_host_and_engine_specific_fields() {
    let mut change = login();
    assert!(change.validate("mysql").is_err());
    change.host = Some("localhost".into());
    assert!(change.validate("mysql").is_ok());
    assert!(change.validate("postgresql").is_err());
    change.owner = Some("other".into());
    assert!(change.validate("mysql").is_err());
    change.host = Some("a'b".into());
    change.owner = None;
    assert!(change.validate("mysql").is_err());
}

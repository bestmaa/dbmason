use super::super::{Error, Operation, json};
use super::fixture::{page, parse};

#[test]
fn only_explicit_bounded_report_and_grid_sources() {
    assert!(parse(page(25), 25, 1024).validate(true).is_ok());
    assert!(matches!(parse(page(25), 24, 1024).validate(true), Err(Error::Invalid)));
    assert!(matches!(parse(page(25), 25, 1023).validate(true), Err(Error::Invalid)));
    let mut p = page(25);
    p["columns"] = json!([]);
    assert!(matches!(parse(p, 25, 1024).validate(true), Err(Error::Invalid)));
    let mut p = page(25);
    p["columns"] = json!(["password_hash"]);
    assert!(matches!(parse(p, 25, 1024).validate(true), Err(Error::Forbidden)));
    for source in [
        json!({"kind":"query","sql":"SELECT id FROM items"}),
        json!({"kind":"catalog"}),
        json!({"kind":"export","format":"csv","maxRows":25,"maxBytes":1024,"source":page(25)}),
    ] {
        let wire = json!({"kind":"export","format":"json","maxRows":25,"maxBytes":1024,"source":source});
        assert!(serde_json::from_value::<Operation>(wire).is_err());
    }
}

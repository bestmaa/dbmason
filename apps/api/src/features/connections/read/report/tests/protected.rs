use super::super::Error;
use super::fixture::report;

#[test]
fn protected_source_and_sensitive_references_are_denied() {
    let mut value = report();
    value.sources[0].schema = "PG_catalog".into();
    assert!(matches!(value.validate(true), Err(Error::Forbidden)));
    value.sources[0].schema = "MYSQL".into();
    assert!(matches!(value.validate(false), Err(Error::Forbidden)));
    value.sources[0].schema = "public".into();
    value.fields[0].field.column = "API-key".into();
    assert!(matches!(value.validate(true), Err(Error::Forbidden)));
    let mut value = report();
    value.joins[0].left.column = "password_hash".into();
    assert!(matches!(value.validate(true), Err(Error::Forbidden)));
    let mut value = report();
    value.filters[0].field.column = "private note".into();
    assert!(matches!(value.validate(true), Err(Error::Forbidden)));
}

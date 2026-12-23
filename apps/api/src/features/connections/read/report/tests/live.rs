use super::super::{Error, ReportFieldKind, browse::Kind};
use super::fixture::{columns, report};

#[test]
fn typed_fields_and_joins_use_approved_metadata() {
    let mut value = report();
    let mut metadata = columns();
    assert!(value.check(&metadata).is_ok());
    assert_eq!(
        value.filters[0].checked(Kind::Instant).ok().flatten().as_deref(),
        Some("2024-02-29 00:00:00.001")
    );
    metadata[1][0].1 = "text".into();
    assert!(matches!(value.check(&metadata), Err(Error::Invalid)));
    metadata[1][0].1 = "int8".into();
    metadata[0][2].1 = "float8".into();
    assert!(matches!(value.check(&metadata), Err(Error::Invalid)));
    value.fields[1].kind = ReportFieldKind::Count;
    assert!(value.check(&metadata).is_ok());
    metadata[0][1].1 = "text".into();
    assert!(matches!(value.check(&metadata), Err(Error::Invalid)));
    metadata[0][1].1 = "timestamptz".into();
    metadata[1].pop();
    assert!(matches!(value.check(&metadata), Err(Error::Forbidden)));
}

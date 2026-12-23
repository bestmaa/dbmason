use super::super::{Error, ReportColumn, ReportFieldKind};
use super::fixture::report;

#[test]
fn report_shape_and_names_are_bounded() {
    let mut value = report();
    assert!(value.validate(true).is_ok());
    assert!(value.validate(false).is_ok());
    assert_eq!(value.names(), ["day(s1.created)", "sum(s1.amount)", "count(s2.id)", "s2.name"]);
    assert!(value.aggregated());
    value.limit = 101;
    assert!(matches!(value.validate(true), Err(Error::Invalid)));
    value.limit = 1;
    value.joins[0].right.source = 0;
    assert!(matches!(value.validate(true), Err(Error::Invalid)));
    value.joins[0].right.source = 1;
    value.fields[2].field = ReportColumn { source: 2, column: "user_id".into() };
    assert!(matches!(value.validate(true), Err(Error::Invalid)));
    value.fields[2].kind = ReportFieldKind::Sum;
    value.fields[2].field = value.fields[1].field.clone();
    assert!(matches!(value.validate(true), Err(Error::Invalid)));
}

use super::super::{ReportFilterOp, browse::Kind};
use super::fixture::report;

#[test]
fn typed_filter_literals_and_nulls() {
    let mut value = report();
    let filter = &mut value.filters[0];
    filter.op = ReportFilterOp::Eq;
    filter.value = Some("1e9".into());
    assert!(filter.checked(Kind::Number).is_err());
    filter.value = Some("9.001".into());
    assert_eq!(filter.checked(Kind::Number).ok().flatten().as_deref(), Some("9.001"));
    filter.value = Some("".into());
    assert!(filter.checked(Kind::Text).is_ok());
    filter.op = ReportFilterOp::Lt;
    assert!(filter.checked(Kind::Text).is_err());
    filter.op = ReportFilterOp::IsNull;
    assert!(filter.checked(Kind::Text).is_err());
    filter.value = None;
    assert!(matches!(filter.checked(Kind::Other), Ok(None)));
    filter.op = ReportFilterOp::Eq;
    assert!(filter.checked(Kind::Text).is_err());
}

use super::super::{Error, ReportColumn, ReportField, ReportFieldKind, ReportFilter, ReportFilterOp};
use super::fixture::report;

#[test]
fn bounds_for_every_collection_and_filter_value() {
    let mut report = report();
    report.fields = (0..17)
        .map(|i| ReportField {
            kind: ReportFieldKind::Value,
            field: ReportColumn { source: 0, column: format!("column_{i}") },
        })
        .collect();
    assert!(matches!(report.validate(true), Err(Error::Invalid)));
    report.fields.truncate(1);
    report.filters = (0..7)
        .map(|_| ReportFilter {
            field: ReportColumn { source: 0, column: "id".into() },
            op: ReportFilterOp::Eq,
            value: Some("1".into()),
        })
        .collect();
    assert!(matches!(report.validate(true), Err(Error::Invalid)));
    report.filters.truncate(1);
    report.filters[0].value = Some("a".repeat(257));
    assert!(matches!(report.validate(true), Err(Error::Invalid)));
    report.filters.clear();
    report.sources.clear();
    assert!(matches!(report.validate(true), Err(Error::Invalid)));
}

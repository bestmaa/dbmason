use super::super::{ReportFilter, ReportSource};
use crate::features::connections::read::Operation;
use serde_json::json;

#[test]
fn strict_wire_and_explicit_nullable_values() {
    let fields = json!({"kind":"reportFields","schema":"public","table":"sales"});
    assert!(matches!(serde_json::from_value::<Operation>(fields), Ok(Operation::ReportFields(_))));
    assert!(
        serde_json::from_value::<ReportSource>(
            json!({"schema":"public","table":"sales","connection":"other"})
        )
        .is_err()
    );
    let column = json!({"source":0,"column":"id"});
    assert!(serde_json::from_value::<ReportFilter>(json!({"field":column.clone(),"op":"isNull"})).is_err());
    let filter = json!({"field":column.clone(),"op":"isNull","value":null});
    assert!(serde_json::from_value::<ReportFilter>(filter).is_ok());
    assert!(
        serde_json::from_value::<ReportFilter>(json!({"field":column,"op":"contains","value":"x"})).is_err()
    );
}

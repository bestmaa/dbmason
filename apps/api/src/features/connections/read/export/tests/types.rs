use super::super::{ExportFormat, ExportKind};
use super::fixture::{export, output};

#[test]
fn metadata_maps_exact_fields_and_nonfinite_values_keep_text() {
    let names = vec!["large".to_owned(), "flag".to_owned(), "document".to_owned()];
    let columns = vec![
        ("large".into(), "int8".into(), "YES".into(), "1".into()),
        ("flag".into(), "bool".into(), "YES".into(), "2".into()),
        ("document".into(), "jsonb".into(), "YES".into(), "3".into()),
    ];
    let kinds = ExportKind::projection(&names, &columns).ok().unwrap();
    assert!(kinds == [ExportKind::Number, ExportKind::Boolean, ExportKind::Json]);
    assert!(ExportKind::projection(&["unknown".into()], &columns).is_err());
    let mut out = output(&["n"], &[ExportKind::Number], 1);
    assert!(out.push(vec![Some("-Infinity".into())]).is_ok());
    let file = export(ExportFormat::Json, 1, 1024).file(&out).ok().unwrap();
    assert!(file.text.contains("[\"-Infinity\"]"));
    let file = export(ExportFormat::Csv, 1, 1024).file(&out).ok().unwrap();
    assert!(file.text.contains("\"'-Infinity\""));
}

use super::super::super::{Error, ExportFormat, ExportKind};
use super::super::fixture::{export, output};

#[test]
fn clipped_rows_are_never_emitted_and_invalid_typed_cells_fail_closed() {
    let mut out = output(&["n"], &[ExportKind::Number], 3);
    assert!(out.push(vec![Some("1".into())]).is_ok());
    assert!(out.push(vec![Some("9".repeat(32769))]).is_ok());
    assert!(out.push(vec![Some("2".into())]).is_ok());
    let file = export(ExportFormat::Json, 3, 1_048_576).file(&out).ok().unwrap();
    assert_eq!(file.rows, 1);
    assert!(file.truncated);
    assert_eq!(file.text, "{\"columns\":[\"n\"],\"rows\":[[1]],\"truncated\":true}");
    for text in ["1 OR 1=1", "01", "1 ", "+1", "null", "1e"] {
        let mut invalid = output(&["n"], &[ExportKind::Number], 1);
        assert!(invalid.push(vec![Some(text.into())]).is_ok());
        assert!(matches!(export(ExportFormat::Json, 1, 1024).file(&invalid), Err(Error::Invalid)));
        assert!(export(ExportFormat::Csv, 1, 1024).file(&invalid).is_err());
    }
}

#[test]
fn metadata_that_cannot_fit_is_rejected() {
    let name = "x".repeat(1100);
    let out = output(&[&name], &[ExportKind::String], 1);
    assert!(export(ExportFormat::Json, 1, 1024).file(&out).is_err());
    assert!(export(ExportFormat::Csv, 1, 1024).file(&out).is_err());
}

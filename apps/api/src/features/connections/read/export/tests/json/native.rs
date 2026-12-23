use super::super::super::{ExportFormat, ExportKind, Value};
use super::super::fixture::{export, output};

#[test]
fn native_json_preserves_reserved_looking_keys_and_rejects_trailing_text() {
    let mut out = output(&["document"], &[ExportKind::Json], 1);
    let document = "{\"$serde_json::private::Number\":\"123\"}";
    assert!(out.push(vec![Some(document.into())]).is_ok());
    let file = export(ExportFormat::Json, 1, 1024).file(&out).ok().unwrap();
    assert!(file.text.contains(document));
    let parsed: Value = serde_json::from_str(&file.text).unwrap();
    assert_eq!(parsed["rows"][0][0]["$serde_json::private::Number"], "123");
    let mut invalid = output(&["document"], &[ExportKind::Json], 1);
    assert!(invalid.push(vec![Some("{}],\"truncated\":false}".into())]).is_ok());
    assert!(export(ExportFormat::Json, 1, 1024).file(&invalid).is_err());
    assert!(export(ExportFormat::Csv, 1, 1024).file(&invalid).is_err());
}

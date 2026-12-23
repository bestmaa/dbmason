mod clipping;
use super::super::{ExportFormat, ExportKind, Value};
use super::fixture::{export, output};

#[test]
fn byte_boundary_includes_entire_header_and_trailer() {
    let mut sample = output(&["x"], &[ExportKind::String], 1);
    assert!(sample.push(vec![Some(String::new())]).is_ok());
    let overhead = export(ExportFormat::Json, 1, 1024).file(&sample).ok().unwrap().bytes;
    let mut exact = output(&["x"], &[ExportKind::String], 1);
    assert!(exact.push(vec![Some("a".repeat(1024 - overhead))]).is_ok());
    let file = export(ExportFormat::Json, 1, 1024).file(&exact).ok().unwrap();
    assert_eq!(file.bytes, 1024);
    assert!(!file.truncated);
    let mut wide = output(&["x"], &[ExportKind::String], 2);
    for _ in 0..2 {
        assert!(wide.push(vec![Some("é".repeat(450))]).is_ok());
    }
    let file = export(ExportFormat::Json, 2, 1024).file(&wide).ok().unwrap();
    assert_eq!(file.rows, 1);
    assert!(file.truncated && file.bytes <= 1024 && file.bytes == file.text.len());
    let parsed: Value = serde_json::from_str(&file.text).unwrap();
    assert_eq!(parsed["truncated"], true);
}

mod native;
mod sample;
use super::super::{ExportFormat, Value};
use super::fixture::export;

#[test]
fn json_preserves_exact_numbers_boolean_native_json_and_null() {
    let out = sample::output();
    let file = export(ExportFormat::Json, 1, 1024).file(&out).ok().unwrap();
    let parsed: Value = serde_json::from_str(&file.text).unwrap();
    assert!(file.text.contains("[184467440737095516150000,123456789012345.1234567890,true,"));
    assert_eq!(parsed["rows"][0][2], true);
    assert!(file.text.contains("{\"n\":9007199254740993}"));
    assert_eq!(parsed["rows"][0][4], "नमस्ते");
    assert!(parsed["rows"][0][5].is_null());
    assert_eq!(parsed["truncated"], false);
    assert_eq!(file.bytes, file.text.len());
}

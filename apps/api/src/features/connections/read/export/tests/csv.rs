use super::super::{ExportFormat, ExportKind};
use super::fixture::{export, output};
use super::push;

#[test]
fn csv_escapes_headers_text_and_controls_but_keeps_valid_numbers() {
    let mut out = output(
        &["=header", "name", "number", "empty"],
        &[ExportKind::String, ExportKind::String, ExportKind::Number, ExportKind::String],
        2,
    );
    push(&mut out, &[Some(" \t=1"), Some("हिंदी,\"line\"\nnext"), Some("-123.450"), None]);
    push(&mut out, &[Some("\u{feff}@cmd"), Some("normal"), Some("9007199254740993"), Some("")]);
    let file = export(ExportFormat::Csv, 2, 1024).file(&out).ok().unwrap();
    assert_eq!(
        file.text,
        "\"'=header\",\"name\",\"number\",\"empty\"\r\n\"' \t=1\",\"हिंदी,\"\"line\"\"\nnext\",-123.450,\r\n\"'\u{feff}@cmd\",\"normal\",9007199254740993,\"\"\r\n"
    );
    assert_eq!(file.bytes, file.text.len());
    assert_eq!(file.rows, 2);
    assert!(!file.truncated);
}

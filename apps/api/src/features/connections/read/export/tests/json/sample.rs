use super::super::super::{
    ExportKind::{Boolean, Json, Number, String as Text},
    Output,
};
use super::super::{fixture, push};

pub(super) fn output() -> Output {
    let mut out = fixture::output(
        &["integer", "decimal", "flag", "data", "text", "missing"],
        &[Number, Number, Boolean, Json, Text, Text],
        1,
    );
    push(
        &mut out,
        &[
            Some("184467440737095516150000"),
            Some("123456789012345.1234567890"),
            Some("true"),
            Some("{\"n\":9007199254740993}"),
            Some("नमस्ते"),
            None,
        ],
    );
    out
}

use super::{Operation, Row};
pub fn classify(op: Operation, data: &Option<Row>, row: &Row, skip: bool) -> &'static str {
    match (op, data) {
        (Operation::Delete | Operation::Update, None) => "conflict",
        (Operation::Insert | Operation::Import, Some(existing)) => {
            if skip && existing == row {
                "skipped"
            } else {
                "conflict"
            }
        }
        _ => "ready",
    }
}

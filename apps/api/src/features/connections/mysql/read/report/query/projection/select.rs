use super::{Report, expression};

pub fn select(report: &Report) -> String {
    report
        .fields
        .iter()
        .enumerate()
        .map(|(i, field)| format!("{} AS c{i}", expression::field(field)))
        .collect::<Vec<_>>()
        .join(",")
}

pub fn clipped(report: &Report) -> String {
    (0..report.fields.len())
        .map(|i| format!("SUBSTRING(CAST(r.c{i} AS CHAR CHARACTER SET utf8mb4),1,32769)"))
        .collect::<Vec<_>>()
        .join(",")
}

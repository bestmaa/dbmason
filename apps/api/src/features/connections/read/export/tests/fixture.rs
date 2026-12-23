use super::super::{Export, ExportFormat, ExportKind, Operation, Output, Value, json};

pub fn parse(source: Value, rows: usize, bytes: usize) -> Export {
    let operation: Operation = serde_json::from_value(
        json!({"kind":"export","format":"json","maxRows":rows,"maxBytes":bytes,"source":source}),
    )
    .unwrap();
    let Operation::Export(export) = operation else { panic!() };
    export
}

pub fn page(rows: usize) -> Value {
    json!({"kind":"page","schema":"public","table":"items","columns":["id"],"describe":false,"limit":rows,"offset":0})
}

pub fn export(format: ExportFormat, rows: usize, bytes: usize) -> Export {
    let mut export = parse(page(rows), rows, bytes);
    export.format = format;
    export
}

pub fn output(names: &[&str], kinds: &[ExportKind], limit: usize) -> Output {
    let mut out = Output::new(names.iter().map(|name| (*name).into()).collect(), limit);
    assert!(out.set_export_kinds(kinds.to_vec()).is_ok());
    out
}

use super::super::{Report, browse::Column};
use serde_json::json;

pub fn report() -> Report {
    serde_json::from_value(json!({
        "sources":[{"schema":"public","table":"sales"},{"schema":"public","table":"accounts"}],
        "joins":[{"kind":"left","left":{"source":0,"column":"account_id"},"right":{"source":1,"column":"id"}}],
        "fields":[{"kind":"day","field":{"source":0,"column":"created"}},
            {"kind":"sum","field":{"source":0,"column":"amount"}},
            {"kind":"count","field":{"source":1,"column":"id"}},
            {"kind":"value","field":{"source":1,"column":"name"}}],
        "filters":[{"field":{"source":0,"column":"created"},"op":"gte","value":"2024-02-29T00:00:00.001Z"}],
        "limit":100
    })).unwrap()
}

fn column(name: &str, kind: &str) -> Column {
    (name.into(), kind.into(), "YES".into(), "1".into())
}

pub fn columns() -> Vec<Vec<Column>> {
    vec![
        vec![column("account_id", "int4"), column("created", "timestamptz"), column("amount", "numeric")],
        vec![column("id", "int8"), column("name", "text")],
    ]
}

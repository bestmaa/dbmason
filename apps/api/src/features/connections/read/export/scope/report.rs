use super::super::{Value, json, report::Report};

pub fn scope(report: &Report) -> Value {
    let joins = report
        .joins
        .iter()
        .map(|join| json!({"kind":join.kind,"left":join.left,"right":join.right}))
        .collect::<Vec<_>>();
    let fields =
        report.fields.iter().map(|field| json!({"kind":field.kind,"field":field.field})).collect::<Vec<_>>();
    let filters =
        report.filters.iter().map(|filter| json!({"field":filter.field,"op":filter.op})).collect::<Vec<_>>();
    json!({"kind":"report","sources":report.sources,"joins":joins,"fields":fields,"filters":filters,"limit":report.limit})
}

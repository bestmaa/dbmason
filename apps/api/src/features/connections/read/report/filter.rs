mod checked;
use super::ReportColumn;
use serde::{Deserialize, Deserializer};

#[derive(Clone, Copy, PartialEq, Eq, Deserialize, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ReportFilterOp {
    Eq,
    Ne,
    Lt,
    Lte,
    Gt,
    Gte,
    IsNull,
    NotNull,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ReportFilter {
    pub field: ReportColumn,
    pub op: ReportFilterOp,
    #[serde(deserialize_with = "scalar")]
    pub value: Option<String>,
}

fn scalar<'de, D: Deserializer<'de>>(input: D) -> std::result::Result<Option<String>, D::Error> {
    Option::deserialize(input)
}

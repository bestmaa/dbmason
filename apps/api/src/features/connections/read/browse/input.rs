mod op;
pub use op::Op;
#[derive(Clone, serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Criteria {
    pub filters: Vec<Filter>,
    pub sort: Vec<Sort>,
    pub after: Vec<Option<String>>,
}
#[derive(Clone, serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Filter {
    pub field: String,
    pub op: Op,
    pub values: Vec<String>,
}
#[derive(Clone, serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Sort {
    pub field: String,
    pub direction: Direction,
}
#[derive(Clone, Copy, serde::Deserialize, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Direction {
    Asc,
    Desc,
}

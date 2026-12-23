#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Page {
    pub schema: String,
    pub table: String,
    pub columns: Vec<String>,
    pub describe: bool,
    pub limit: usize,
    pub offset: usize,
}
#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Cell {
    pub schema: String,
    pub table: String,
    pub column: String,
    pub key: String,
    pub value: String,
    pub start: usize,
}

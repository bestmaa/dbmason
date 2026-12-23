mod finish;
mod init;
mod metadata;
mod nodes;
mod projection;
mod push;
use super::{Error, Plan, Result, Value, json};
pub struct Output {
    columns: Vec<String>,
    rows: Vec<Vec<Option<String>>>,
    truncated: bool,
    max: usize,
    remaining: usize,
    cap: usize,
    page: Option<Page>,
    cell: bool,
}
#[derive(Default, serde::Serialize)]
struct Page {
    more: bool,
    clipped: Vec<usize>,
    key: Option<String>,
    choices: Vec<String>,
}

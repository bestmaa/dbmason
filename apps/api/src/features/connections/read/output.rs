mod access;
mod completion;
mod finish;
mod init;
mod metadata;
mod nodes;
mod projection;
mod push;
mod search;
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
    pub search: Option<super::browse::Search>,
}
#[derive(Default, serde::Serialize)]
struct Page {
    more: bool,
    clipped: Vec<usize>,
    key: Option<String>,
    choices: Vec<String>,
}

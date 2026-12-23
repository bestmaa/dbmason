mod access;
mod completion;
mod export;
mod finish;
mod init;
mod metadata;
mod nodes;
mod page;
mod projection;
mod push;
mod search;
use super::export::ExportKind;
use super::{Error, Plan, Result, Value, json};
use page::Page;
pub struct Output {
    columns: Vec<String>,
    rows: Vec<Vec<Option<String>>>,
    truncated: bool,
    max: usize,
    remaining: usize,
    cap: usize,
    page: Option<Page>,
    cell: bool,
    export_kinds: Vec<ExportKind>,
    first_clipped: Option<usize>,
    pub search: Option<super::browse::Search>,
}

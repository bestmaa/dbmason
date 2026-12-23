use super::super::{browse::Criteria, input::window::Page, report::Report};
use super::Operation;
use serde::{Deserialize, Deserializer};

// Deserialize only the three approved nested operation shapes. An export cannot nest another export.
#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase", deny_unknown_fields)]
enum Source {
    Page(Page),
    Search { page: Page, criteria: Criteria },
    Report(Report),
}

pub(super) fn read<'de, D: Deserializer<'de>>(value: D) -> std::result::Result<Box<Operation>, D::Error> {
    let source = Source::deserialize(value)?;
    Ok(Box::new(match source {
        Source::Page(page) => Operation::Page(page),
        Source::Search { page, criteria } => Operation::Search { page, criteria },
        Source::Report(report) => Operation::Report(report),
    }))
}

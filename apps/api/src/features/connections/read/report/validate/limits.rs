use super::{Error, Report, Result};

pub(super) fn check(report: &Report) -> Result<()> {
    let count = report.sources.len();
    if !(1..=3).contains(&count)
        || report.joins.len() != count - 1
        || !(1..=16).contains(&report.fields.len())
        || report.filters.len() > 6
        || !(1..=100).contains(&report.limit)
    {
        return Err(Error::Invalid);
    }
    Ok(())
}

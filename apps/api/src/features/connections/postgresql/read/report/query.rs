mod filters;
mod joins;
mod projection;
use super::{Report, Result, columns::Column};

pub fn build(report: &Report, columns: &[Vec<Column>]) -> Result<(String, Vec<String>)> {
    let select = projection::select(report);
    let group = projection::group(report);
    let relations = joins::render(report);
    let (condition, args) = filters::render(report, columns)?;
    Ok((format!("SELECT {select} FROM {relations}{condition}{group} LIMIT $1"), args))
}

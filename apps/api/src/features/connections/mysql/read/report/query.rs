mod filters;
mod joins;
mod projection;
use super::{Report, Result, columns::Column};

pub fn build(report: &Report, columns: &[Vec<Column>]) -> Result<(String, Vec<String>)> {
    let select = projection::render_select(report);
    let clipped = projection::clipped(report);
    let group = projection::group(report);
    let relations = joins::render(report);
    let (condition, args) = filters::render(report, columns)?;
    let sql =
        format!("SELECT {clipped} FROM (SELECT {select} FROM {relations}{condition}{group} LIMIT ?) AS r");
    Ok((sql, args))
}

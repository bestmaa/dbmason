mod list;
mod verify;
use super::{Db, Report, ReportSource, Result, columns};

pub use list::fields;
const LIMIT: usize = 200;

async fn locked(db: &mut Db, source: &ReportSource) -> Result<Vec<columns::Column>> {
    let plan = source.plan();
    columns::locked(db, &plan).await
}

pub async fn sources(db: &mut Db, report: &Report) -> Result<Vec<Vec<columns::Column>>> {
    let mut visible = Vec::new();
    for source in &report.sources {
        visible.push(locked(db, source).await?);
    }
    Ok(visible)
}

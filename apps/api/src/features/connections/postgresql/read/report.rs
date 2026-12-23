mod metadata;
mod query;
mod rows;
mod stream;
use super::{Db, Error, Output, Result, Session, Value, browse, check, columns, failure};
use crate::features::connections::read::{
    export::ExportKind,
    report::{Report, ReportSource},
};
pub use metadata::fields;
pub use stream::run as run_stream;

pub async fn run(db: &mut Db, ctx: &Session<'_>, report: &Report) -> Result<Output> {
    sqlx::query("SET LOCAL TIME ZONE 'UTC'").execute(&mut *db).await.map_err(failure::map)?;
    let before = metadata::sources(db, report).await?;
    report.check(&before)?;
    let statement = query::build(report, &before)?;
    let mut output = rows::read(db, report, statement).await?;
    let request = ctx.request;
    check(db, &request.user, &request.database, true).await.map_err(|_| Error::Forbidden)?;
    let after = metadata::sources(db, report).await?;
    if before != after {
        return Err(Error::Forbidden);
    }
    report.check(&after)?;
    output.set_export_kinds(ExportKind::report(report, &after)?)?;
    Ok(output)
}

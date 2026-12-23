use super::super::super::{Error, Output, Result, Row};
use super::StreamJob;
use sqlx::postgres::PgRow;

pub(super) async fn push(output: &mut Output, row: PgRow, job: Option<&StreamJob>) -> Result<bool> {
    let values =
        (0..output.names().len()).map(|i| row.try_get(i)).collect::<sqlx::Result<Vec<Option<String>>>>()?;
    if !output.push(values)? {
        return Ok(false);
    }
    if let Some(job) = job {
        job.row(output.last_row().ok_or(Error::Invalid)?).await?;
    }
    Ok(true)
}

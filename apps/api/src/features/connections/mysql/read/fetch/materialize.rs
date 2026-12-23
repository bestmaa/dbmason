use super::super::Output;
use super::{Db, Plan, Result, StreamJob, columns, query, rows};

pub async fn read(db: &mut Db, p: &Plan, job: Option<&StreamJob>) -> Result<(Output, Vec<columns::Column>)> {
    let metadata = columns::locked(db, p).await?;
    let output = columns::resolve(db, p, &metadata).await?;
    let statement = query::build(p, &output);
    let output = rows::read(db, p, output, statement, job).await?;
    Ok((output, metadata))
}

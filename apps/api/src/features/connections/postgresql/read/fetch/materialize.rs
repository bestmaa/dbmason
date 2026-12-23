use super::super::Output;
use super::{Db, Plan, Result, StreamJob, columns, query, rows};

pub fn table(p: &Plan) -> String {
    format!("{}.{}", query::quote(&p.schema), query::quote(&p.table))
}

pub async fn read(db: &mut Db, p: &Plan, job: Option<&StreamJob>) -> Result<(Output, Vec<columns::Column>)> {
    let table = table(p);
    let metadata = columns::locked(db, p, &table).await?;
    let output = columns::resolve(db, p, &metadata).await?;
    let statement = query::build(p, &table, &output);
    let output = rows::read(db, p, output, statement, job).await?;
    Ok((output, metadata))
}

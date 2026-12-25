use super::{Context, Db, Error, Result, Table, pg_writer};
pub async fn run(tx: &mut Db, ctx: &Context<'_>, table: &Table, results: &mut [&'static str]) -> Result<()> {
    let r = ctx.request;
    table.recheck(tx, r).await?;
    for (row, status) in r.rows.iter().zip(results) {
        if *status == "ready" {
            *status = table.apply(tx, row, r.operation).await?
        }
    }
    ctx.authorize().await?;
    pg_writer(tx, &r.user, &r.database).await.map_err(|_| Error::Forbidden)?;
    table.recheck(tx, r).await
}

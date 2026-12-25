use super::{
    Connection, Context, Db, Error, IpAddr, Result, Secret, Table, Value, apply, confirmations, options,
    review, session,
};
pub async fn transaction(ctx: &Context<'_>, ip: IpAddr, login: &Secret) -> Result<Value> {
    let r = ctx.request;
    let ticket = r.confirm.as_deref().map(confirmations::take).transpose()?;
    let mut db = Db::connect_with(&options::build(ip, login)).await?;
    let mut tx = db.begin().await?;
    session::configure(&mut tx, r).await?;
    let table = Table::open(&mut tx, r).await?;
    let review::Review { output, mut results, versions } = review::collect(&mut tx, &table, r).await?;
    ctx.authorize().await?;
    if results.iter().any(|s| matches!(*s, "conflict" | "invalid")) {
        return if ticket.is_some() { Err(Error::Conflict) } else { Ok(output) };
    }
    table.pin_existing(&mut tx, r, &versions).await?;
    let digest = review::digest(ctx, ip, &table, versions, &output);
    let Some(ticket) = ticket else {
        tx.rollback().await?;
        return review::preview(output, digest);
    };
    confirmations::verify(ticket, digest)?;
    apply::run(&mut tx, ctx, &table, &mut results).await?;
    tx.commit().await?;
    review::verified(output, results)
}

mod guard;
mod write;
use super::{
    AssertSqlSafe, Context, Create, Db, Error, Result, Ticket, Value, ident, inventory, json, query,
    query_as, query_scalar,
};
type Authority = (String, String, bool, bool);
pub async fn run(db: &mut Db, ctx: &Context<'_>, c: &Create, ticket: Option<Ticket>) -> Result<Value> {
    guard::absent(db, c, ticket.is_some()).await?;
    let auth = authority(db, c).await?;
    if let Some(proof) = ctx.review(ticket, &auth.1).await? {
        return Ok(json!({
            "status":"preview","proof":proof,"create":c,"database":ctx.request.database,
            "ownerCanCreate":auth.2,"ownerLogin":auth.3
        }));
    }
    write::execute(db, c, &auth.0).await?;
    if auth != authority(db, c).await? {
        return Err(Error::Conflict);
    }
    let row = inventory::rows(db, Some(&c.name), None).await?.pop().ok_or(Error::Remote)?;
    Ok(json!({"status":"verified","schema":row,"database":ctx.request.database,"ownerCanCreate":auth.2}))
}
async fn authority(db: &mut Db, c: &Create) -> Result<Authority> {
    query_as(include_str!("authority.sql")).bind(&c.owner).fetch_optional(db).await?.ok_or(Error::Forbidden)
}

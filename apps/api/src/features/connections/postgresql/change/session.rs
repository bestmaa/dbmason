use super::{Connection, Context, Db, Error, Result, options, query, query_as};
pub async fn open(ctx: &Context<'_>, target: &str) -> Result<Db> {
    let mut db = Db::connect_with(&options::build(ctx.ip, ctx.secret).database(target)).await?;
    query("SET search_path=pg_catalog").execute(&mut db).await?;
    let (user, database): (String, String) =
        query_as("SELECT current_user::text,current_database()::text").fetch_one(&mut db).await?;
    if user != ctx.secret.target.username || database != target {
        return Err(Error::Forbidden);
    }
    Ok(db)
}

use super::{Create, Db, Error, Result, query, query_scalar};
pub async fn absent(db: &mut Db, c: &Create, confirm: bool) -> Result<()> {
    if confirm {
        query("SELECT pg_advisory_xact_lock(hashtext('dbmason.schema'),hashtext($1))")
            .bind(&c.name)
            .execute(&mut *db)
            .await?;
    }
    let exists: bool = query_scalar("SELECT EXISTS(SELECT FROM pg_namespace WHERE nspname::text=$1)")
        .bind(&c.name)
        .fetch_one(&mut *db)
        .await?;
    if exists {
        return Err(Error::Conflict);
    }
    Ok(())
}

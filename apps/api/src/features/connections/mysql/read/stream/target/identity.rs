use super::{Db, Error, Result, Session};
use sqlx::{query_as, query_scalar};

pub(super) async fn id(db: &mut Db, ctx: &Session<'_>) -> Result<i64> {
    let host = ctx.request.host.as_deref().ok_or(Error::Invalid)?;
    let (id, account, database, role): (i64, String, String, String) =
        query_as("SELECT CAST(CONNECTION_ID() AS SIGNED),CURRENT_USER(),DATABASE(),CURRENT_ROLE()")
            .fetch_one(db)
            .await?;
    let expected = format!("{}@{host}", ctx.request.user);
    if id <= 0 || account != expected || database != ctx.request.database || role != "NONE" {
        return Err(Error::Forbidden);
    }
    Ok(id)
}

pub(super) async fn claim(db: &mut Db) -> Result<String> {
    let mut random = [0u8; 16];
    getrandom::fill(&mut random).map_err(|_| Error::Store)?;
    let marker = format!("dbmason-read-{}", hex::encode(random));
    // The server releases this private session marker on disconnect, including KILL CONNECTION.
    let locked: Option<i64> = query_scalar("SELECT GET_LOCK(?,0)").bind(&marker).fetch_one(db).await?;
    if locked != Some(1) {
        return Err(Error::Remote);
    }
    Ok(marker)
}

use super::super::{Completion, Db, Error, Result, explore, query_scalar};
const CANDIDATES: &str = include_str!("../completion.sql");

pub(super) async fn list(db: &mut Db, request: &Completion) -> Result<Vec<String>> {
    let visible: bool =
        query_scalar(explore::VISIBLE_SCHEMA).bind(&request.schema).fetch_one(&mut *db).await?;
    if !visible {
        return Err(Error::Forbidden);
    }
    Ok(query_scalar(CANDIDATES).bind(&request.schema).bind(&request.search).fetch_all(db).await?)
}

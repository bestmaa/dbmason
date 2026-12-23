mod identity;
use super::{Context, Db, Error, Request, Result, Step, Value, account, json, query_scalar, target};
pub use identity::user;
pub async fn object(db: &mut Db, r: &Request, s: &Step) -> Result<String> {
    query_scalar(include_str!("guard.sql"))
        .bind(&r.user)
        .bind(&r.host)
        .bind(&r.database)
        .bind(format!("{:?}", s.scope))
        .bind(&s.object)
        .bind(&s.column)
        .bind(s.right.name())
        .bind(s.wanted())
        .fetch_optional(db)
        .await?
        .ok_or(Error::Forbidden)
}

mod queries;
use super::super::super::Secret;
use super::super::{Db, Error, Result, query_scalar, session};
use queries::{DATABASES, GRANTABLE};
use std::net::IpAddr;
pub async fn inspect(db: &mut Db, ip: IpAddr, secret: &Secret, database: &str, oid: &str) -> Result<()> {
    let names: Vec<String> = query_scalar(DATABASES).bind(oid).fetch_all(&mut *db).await?;
    if names.len() > 12 {
        return Err(Error::Forbidden);
    }
    for name in names {
        let mut other;
        let target = if name == database {
            &mut *db
        } else {
            other = session::connect(ip, secret, &name).await?;
            &mut other
        };
        if query_scalar::<_, bool>(GRANTABLE).bind(oid).fetch_one(target).await? {
            return Err(Error::Forbidden);
        }
    }
    Ok(())
}

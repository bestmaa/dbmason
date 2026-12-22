use super::{AssertSqlSafe, Change, Db, Error, Result, ident, query, query_scalar};
pub async fn connect(db: &mut Db, c: &Change) -> Result<()> {
    let role = ident(&c.name);
    for name in &c.connect {
        let sql = format!("GRANT CONNECT ON DATABASE {} TO {role}", ident(name));
        query(AssertSqlSafe(sql)).execute(&mut *db).await?;
        let ok: bool = query_scalar(
            "SELECT EXISTS(SELECT FROM pg_database d,
            aclexplode(datacl) a JOIN pg_roles r ON r.oid=a.grantee
            WHERE d.datname=$1 AND r.rolname=$2 AND a.privilege_type='CONNECT')",
        )
        .bind(name)
        .bind(&c.name)
        .fetch_one(&mut *db)
        .await?;
        if !ok {
            return Err(Error::Remote);
        }
    }
    Ok(())
}

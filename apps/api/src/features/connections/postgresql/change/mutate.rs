mod grant;
use super::{AssertSqlSafe, Change, Db, Error, Kind, Result, ident, query, query_scalar, scram};
pub async fn apply(db: &mut Db, c: &Change) -> Result<Option<String>> {
    let role = ident(&c.name);
    let mut password = None;
    let sql = match c.kind {
        Kind::Enable => format!("ALTER ROLE {role} LOGIN"),
        Kind::Disable => format!("ALTER ROLE {role} NOLOGIN"),
        Kind::DropLogin => format!("DROP ROLE {role}"),
        Kind::Rotate | Kind::CreateLogin => {
            let (plain, verifier) = scram::generate()?;
            password = Some(plain);
            if c.creating() {
                format!("CREATE ROLE {role} LOGIN PASSWORD '{verifier}'")
            } else {
                format!("ALTER ROLE {role} PASSWORD '{verifier}'")
            }
        }
        _ => return Err(Error::Invalid),
    };
    query(AssertSqlSafe(sql)).execute(&mut *db).await?;
    grant::connect(db, c).await?;
    Ok(password)
}

use super::{AssertSqlSafe, Change, Db, Error, Executor, Kind, Result, Row};
fn literal(value: &str) -> String {
    format!("'{}'", value.replace('\'', "''"))
}
pub async fn apply(db: &mut Db, c: &Change) -> Result<Option<String>> {
    let account = format!("{}@{}", literal(&c.name), literal(c.host.as_deref().ok_or(Error::Invalid)?));
    let statement = match c.kind {
        Kind::CreateLogin => {
            format!("CREATE USER {account} IDENTIFIED WITH caching_sha2_password BY RANDOM PASSWORD")
        }
        Kind::Rotate => format!("ALTER USER {account} IDENTIFIED BY RANDOM PASSWORD"),
        Kind::Disable => format!("ALTER USER {account} ACCOUNT LOCK"),
        Kind::Enable => format!("ALTER USER {account} ACCOUNT UNLOCK"),
        Kind::DropLogin => format!("DROP USER {account}"),
        _ => return Err(Error::Invalid),
    };
    if matches!(c.kind, Kind::CreateLogin | Kind::Rotate) {
        let row = db.fetch_one(AssertSqlSafe(statement)).await?;
        return Ok(Some(row.try_get(2)?));
    }
    db.execute(AssertSqlSafe(statement)).await?;
    Ok(None)
}

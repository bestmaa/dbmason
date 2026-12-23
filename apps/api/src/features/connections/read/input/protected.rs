use super::super::{Error, Result};
pub fn check(pg: bool, user: String, schema: String) -> Result<()> {
    if (pg
        && (user.starts_with("pg_")
            || user == "postgres"
            || matches!(schema.as_str(), "postgres" | "template0" | "template1")))
        || (!pg
            && (user == "root"
                || user.starts_with("mysql.")
                || matches!(schema.as_str(), "mysql" | "sys" | "information_schema" | "performance_schema")))
    {
        return Err(Error::Forbidden);
    }
    Ok(())
}

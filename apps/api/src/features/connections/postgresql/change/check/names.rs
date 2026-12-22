pub fn valid_database(s: &str) -> bool {
    !matches!(s.to_ascii_lowercase().as_str(), "postgres" | "template0" | "template1")
}
use super::{Error, Result};
pub fn role(name: &str) -> Result<()> {
    if name.to_ascii_lowercase().starts_with("pg_")
        || matches!(
            name.to_ascii_lowercase().as_str(),
            "postgres" | "public" | "current_user" | "session_user" | "current_role"
        )
    {
        return Err(Error::Forbidden);
    }
    Ok(())
}

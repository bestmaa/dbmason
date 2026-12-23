use super::super::{Error, Request, Result, identifier};
impl Request {
    pub fn validate(&self, engine: &str) -> Result<()> {
        if self.password.is_empty() || self.password.len() > 4096 || self.password.contains('\0') {
            return Err(Error::Invalid);
        }
        target(engine, &self.database, &self.user, self.host.as_deref())
    }
}
pub fn target(engine: &str, database: &str, user: &str, host: Option<&str>) -> Result<()> {
    let pg = engine == "postgresql";
    if !matches!(engine, "postgresql" | "mysql")
        || !super::super::object_name(database, pg)
        || !identifier(user)
        || user.len() > if pg { 63 } else { 32 }
        || pg == host.is_some()
        || host.is_some_and(|value| !valid_host(value))
    {
        return Err(Error::Invalid);
    }
    super::protected::check(pg, user.to_ascii_lowercase(), database.to_ascii_lowercase())
}
fn valid_host(s: &str) -> bool {
    s == "%" || s.parse::<std::net::IpAddr>().is_ok() || (s.len() <= 255 && s.split('.').all(identifier))
}

use super::super::{Error, Request, Result, identifier};
impl Request {
    pub fn validate(&self, engine: &str) -> Result<()> {
        let pg = engine == "postgresql";
        let schema = self.database.to_ascii_lowercase();
        let user = self.user.to_ascii_lowercase();
        if !super::super::object_name(&self.database, pg)
            || !identifier(&self.user)
            || self.user.len() > if pg { 63 } else { 32 }
            || self.password.is_empty()
            || self.password.len() > 4096
            || self.password.contains('\0')
            || pg == self.host.is_some()
            || self.host.as_deref().is_some_and(|host| !valid_host(host))
        {
            return Err(Error::Invalid);
        }
        super::protected::check(pg, user, schema)
    }
}
fn valid_host(s: &str) -> bool {
    s == "%" || s.parse::<std::net::IpAddr>().is_ok() || (s.len() <= 255 && s.split('.').all(identifier))
}

use super::super::{Error, Request, Result, identifier};
impl Request {
    pub fn validate(&self, engine: &str) -> Result<()> {
        let pg = engine == "postgresql";
        let schema = self.database.to_ascii_lowercase();
        let user = self.user.to_ascii_lowercase();
        if !identifier(&self.database)
            || (pg && self.database.len() > 63)
            || !identifier(&self.user)
            || self.user.len() > if pg { 63 } else { 32 }
            || self.password.is_empty()
            || self.password.len() > 4096
            || self.password.contains('\0')
            || pg == self.host.is_some()
            || self.host.as_deref().is_some_and(|host| !super::valid_host(host))
        {
            return Err(Error::Invalid);
        }
        super::protected::check(pg, user, schema)
    }
}

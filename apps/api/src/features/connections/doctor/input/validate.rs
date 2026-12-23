use super::{Error, Request, Result};
fn valid(s: &str, max: usize) -> bool {
    !s.trim().is_empty() && s.len() <= max && !s.chars().any(char::is_control)
}
impl Request {
    pub fn validate(&self, mysql: bool) -> Result<()> {
        let limit = if mysql { 64 } else { 63 };
        let host = self.host.as_deref();
        if !valid(&self.database, limit)
            || self.login.as_ref().is_some_and(|l| {
                !valid(&l.user, if mysql { 32 } else { 63 })
                    || l.password.is_empty()
                    || l.password.len() > 4096
                    || l.password.contains('\0')
            })
            || mysql != host.is_some()
            || host.is_some_and(|h| !valid(h, 255))
            || mysql == self.schema.is_some()
            || self.schema.as_deref().is_some_and(|s| !valid(s, 63))
            || self.sequence.as_deref().is_some_and(|s| mysql || !valid(s, 63))
        {
            return Err(Error::Invalid);
        }
        Ok(())
    }
}

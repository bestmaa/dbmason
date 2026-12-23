use super::{Error, Request, Result};
fn name(s: &str) -> bool {
    !s.is_empty() && s.len() <= 63 && s.bytes().all(|c| c.is_ascii_alphanumeric() || b"_-.".contains(&c))
}
impl Request {
    pub fn validate(&self, engine: &str) -> Result<()> {
        if engine != "postgresql"
            || !name(&self.database)
            || matches!(self.database.to_ascii_lowercase().as_str(), "postgres" | "template0" | "template1")
            || self.after.as_ref().is_some_and(|v| v.len() > 63 || v.contains('\0'))
            || self.after.is_some() && self.create.is_some()
            || self.create.is_none() && self.confirm.is_some()
        {
            return Err(Error::Invalid);
        }
        if let Some(c) = &self.create {
            let ns = c.name.to_ascii_lowercase();
            if !name(&ns)
                || !name(&c.owner)
                || ns.starts_with("pg_")
                || matches!(ns.as_str(), "public" | "information_schema")
            {
                return Err(Error::Invalid);
            }
        }
        Ok(())
    }
}

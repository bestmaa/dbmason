mod scope;
use super::{Error, Request, Result, Right, Scope, Step};
mod names;
use names::{name, valid_host};
impl Request {
    pub fn validate(&self, engine: &str) -> Result<()> {
        let database = self.database.to_ascii_lowercase();
        if engine != "mysql"
            || !name(&self.user)
            || self.user.len() > 32
            || !name(&database)
            || matches!(database.as_str(), "mysql" | "sys" | "information_schema" | "performance_schema")
            || !valid_host(&self.host)
            || !(1..=12).contains(&self.steps.len())
        {
            return Err(Error::Invalid);
        }
        for (i, s) in self.steps.iter().enumerate() {
            if (s.scope == Scope::Database && database.len() + database.matches('_').count() > 64)
                || !s.valid()
                || self.steps[..i].iter().any(|earlier| earlier.conflicts(s))
            {
                return Err(Error::Invalid);
            }
        }
        Ok(())
    }
}

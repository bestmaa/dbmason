mod scope;
use super::{Error, Request, Result, Right, Scope, Step};
fn name(s: &str) -> bool {
    !s.is_empty() && s.len() <= 63 && s.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_')
}
impl Request {
    pub fn validate(&self, engine: &str) -> Result<()> {
        let db = self.database.to_ascii_lowercase();
        if engine != "postgresql"
            || !name(&self.user)
            || !name(&db)
            || matches!(db.as_str(), "postgres" | "template0" | "template1")
            || !(1..=12).contains(&self.steps.len())
            || self.create() && self.steps.len() != 1
            || self.allow_create != (self.create() && self.confirm.is_some())
        {
            return Err(Error::Invalid);
        }
        for (i, step) in self.steps.iter().enumerate() {
            if !step.valid() || self.steps[..i].iter().any(|s| s.key() == step.key()) {
                return Err(Error::Invalid);
            }
        }
        Ok(())
    }
}

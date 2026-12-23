use super::super::{Error, Result};
use super::Privileges;
use std::collections::HashSet;
#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Request {
    pub targets: Vec<Privileges>,
}
impl Request {
    pub fn first(&self) -> Result<&Privileges> {
        self.targets.first().ok_or(Error::Invalid)
    }
    pub fn validate(&self) -> Result<()> {
        let first = self.first()?;
        let mut seen = HashSet::new();
        for item in &self.targets {
            if self.targets.len() > 8 || !item.valid() || item.reference() != first.reference() {
                return Err(Error::Invalid);
            }
            if !seen.insert(scope::account(first, item)?) {
                return Err(Error::Invalid);
            }
        }
        Ok(())
    }
}
mod scope;

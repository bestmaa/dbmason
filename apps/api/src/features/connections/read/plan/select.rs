mod exclusion;
use super::{Error, Plan, Result};

impl Plan {
    pub fn columns(&self, mut available: Vec<String>) -> Result<Vec<String>> {
        available.retain(|name| Self::publishable(name));
        if available.is_empty() {
            return Err(Error::Forbidden);
        }
        if self.window.paged() && self.columns.is_empty() {
            available.truncate(32);
        }
        let selected = if self.columns.is_empty() { &available } else { &self.columns };
        if selected.len() > 32 {
            return Err(Error::Invalid);
        }
        if selected.iter().any(|c| !available.contains(c))
            || self.order.as_ref().is_some_and(|(name, _)| !available.contains(name))
            || self.filter.as_ref().is_some_and(|(name, _)| !available.contains(name))
        {
            return Err(Error::Forbidden);
        }
        Ok(selected.clone())
    }
}

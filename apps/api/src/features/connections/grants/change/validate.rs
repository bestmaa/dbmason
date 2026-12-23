mod scope;
use super::{Change, Error, Result};
fn name(s: &str, n: usize) -> bool {
    !s.is_empty() && s.len() <= n && s.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_')
}
impl Change {
    pub fn validate(&self, engine: &str) -> Result<()> {
        let pg = engine == "postgresql";
        let max = if pg { 63 } else { 64 };
        if !self.scope(engine)
            || !name(&self.table, max)
            || !name(&self.database, max)
            || !name(&self.user, if pg { 63 } else { 32 })
        {
            return Err(Error::Invalid);
        }
        Ok(())
    }
}

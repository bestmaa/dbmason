#[cfg(test)]
mod tests;
use super::{Change, Error, Kind, Result};
fn name(s: &str, max: usize) -> bool {
    !s.is_empty() && s.len() <= max && s.bytes().all(|c| c.is_ascii_alphanumeric() || b"_-.".contains(&c))
}
impl Change {
    pub fn validate(&self, engine: &str) -> Result<()> {
        let pg = engine == "postgresql";
        let db = self.kind == Kind::CreateDatabase;
        let host = self.host.as_deref();
        let mysql_limit = if db { 64 } else { 32 };
        let limit = if pg { 63 } else { mysql_limit };
        if !matches!(engine, "postgresql" | "mysql")
            || !name(&self.name, limit)
            || (!pg && db && self.name.contains('.'))
            || host.is_some() != (!pg && !db)
            || host.is_some_and(|h| h.bytes().any(|b| b.is_ascii_uppercase()))
            || host.is_some_and(|h| h != "%" && !(name(h, 255) || h.parse::<std::net::Ipv6Addr>().is_ok()))
            || self.owner.as_deref().is_some_and(|s| !pg || !db || !name(s, 63))
            || self.connect.len() > 12
            || self.connect.iter().any(|s| !pg || self.kind != Kind::CreateLogin || !name(s, 63))
        {
            return Err(Error::Invalid);
        }
        Ok(())
    }
}

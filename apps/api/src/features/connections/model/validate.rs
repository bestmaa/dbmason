use super::super::{Error, Result, network};
use super::Edit;

fn text(value: &str, max: usize) -> bool {
    !value.trim().is_empty() && value.chars().count() <= max && !value.contains('\0')
}

fn valid(host: &str, port: u16, ssl: &str) -> bool {
    port > 0 && network::valid_host(host) && matches!(ssl, "disable" | "prefer" | "require" | "verify-full")
}

impl Edit {
    pub fn validate(&self) -> Result<()> {
        let profile = &self.profile;
        let target = &profile.target;
        if !matches!(profile.engine.as_str(), "postgresql" | "mysql")
            || !text(&profile.name, 80)
            || !text(&target.username, 320)
            || !text(&target.database, 320)
            || !valid(&target.host, target.port, &target.ssl_mode)
            || profile.external.as_ref().is_some_and(|e| !valid(&e.host, e.port, &e.ssl_mode))
            || self.replacement.as_ref().is_some_and(|p| p.is_empty() || p.len() > 4096 || p.contains('\0'))
        {
            return Err(Error::Invalid);
        }
        Ok(())
    }
}

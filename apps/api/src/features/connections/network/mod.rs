mod address;
mod deadline;
mod host;
#[cfg(test)]
mod tests;
use super::{Error, Result};
pub use host::valid_host;
use std::{net::IpAddr, time::Duration};
use tokio::net::lookup_host;
pub async fn resolve(host: &str, port: u16) -> Result<IpAddr> {
    let allow = std::env::var("DATABASE_HOST_ALLOWLIST").unwrap_or_default();
    if !host::allowed(host, &allow) {
        return Err(Error::Forbidden);
    }
    deadline::bounded(lookup_host((host, port)), Duration::from_secs(2)).await
}

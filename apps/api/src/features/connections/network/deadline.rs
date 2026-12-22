use super::{Error, Result, address};
use std::{
    net::{IpAddr, SocketAddr},
    time::Duration,
};
use tokio::time::timeout;

pub async fn bounded<F, I>(query: F, limit: Duration) -> Result<IpAddr>
where
    F: Future<Output = std::io::Result<I>>,
    I: Iterator<Item = SocketAddr>,
{
    let results = timeout(limit, query).await.map_err(|_| Error::Timeout)?.map_err(|_| Error::Remote)?;
    let mut ips: Vec<_> = results.map(|s| s.ip()).collect();
    if ips.iter().any(address::blocked) {
        return Err(Error::Forbidden);
    }
    ips.sort_by_key(IpAddr::is_ipv6);
    ips.first().copied().ok_or(Error::Remote)
}

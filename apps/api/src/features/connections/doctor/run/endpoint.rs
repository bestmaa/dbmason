use super::{Duration, Error, IpAddr, Report, Secret, Status::*, network, timeout};
use tokio::net::TcpStream;
pub async fn resolve(report: &mut Report, s: &Secret) -> Option<IpAddr> {
    let t = &s.target;
    report.policy = Unknown;
    if std::env::var("DATABASE_HOST_ALLOWLIST").unwrap_or_default().trim().is_empty() {
        report.policy = Failed;
        return None;
    }
    let ip = match network::resolve(&t.host, t.port).await {
        Ok(ip) => ip,
        Err(Error::Forbidden) => {
            report.policy = Failed;
            return None;
        }
        Err(_) => {
            report.issue = "resolution";
            report.reachable = Failed;
            return None;
        }
    };
    report.policy = Passed;
    report.reachable = Unknown;
    let open = timeout(Duration::from_secs(2), TcpStream::connect((ip, t.port))).await;
    let reached = matches!(open, Ok(Ok(_)));
    report.reachable = reached.into();
    reached.then_some(ip)
}

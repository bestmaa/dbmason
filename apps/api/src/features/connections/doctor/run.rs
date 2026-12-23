mod endpoint;
use super::{Duration, Error, IpAddr, Report, Request, Secret, Status, mysql, network, postgresql, timeout};
pub async fn inspect(report: &mut Report, s: &Secret, r: &Request, mysql: bool) {
    let Some(ip) = endpoint::resolve(report, s).await else {
        return;
    };
    let full = s.target.ssl_mode == "verify-full";
    if full {
        report.certificate = Status::Unknown;
    } else {
        report.login = Status::Unknown;
    }
    let result = if mysql {
        mysql::doctor::check(report, ip, s, r).await
    } else {
        postgresql::doctor::check(report, ip, s, r).await
    };
    if let Err(error) = result {
        if report.login == Status::Passed {
            report.issue = "metadata";
            return;
        }
        report.rejected(full, super::classify::issue(&error, mysql));
    }
}

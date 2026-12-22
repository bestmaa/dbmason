use super::{Error, Result, Secret, mysql, network, postgresql};
use tokio::time::{Duration, timeout};

pub async fn verify(engine: &str, secret: &Secret, principals: bool) -> Result<Vec<String>> {
    let target = &secret.target;
    let ip = network::resolve(&target.host, target.port).await?;
    let connect = async {
        match engine {
            "postgresql" => postgresql::verify(ip, secret, principals).await,
            "mysql" => mysql::verify(ip, secret, principals).await,
            _ => Err(sqlx::Error::RowNotFound),
        }
    };
    timeout(Duration::from_secs(5), connect).await.map_err(|_| Error::Timeout)?.map_err(|_| Error::Remote)
}

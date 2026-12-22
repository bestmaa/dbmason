use super::super::{Context, Error, Result, Value, mysql, postgresql};
use tokio::time::{Duration, timeout};
pub async fn remote(engine: &str, ctx: &Context<'_>) -> Result<Value> {
    timeout(Duration::from_secs(7), async {
        match engine {
            "postgresql" => postgresql::apply(ctx).await,
            "mysql" => mysql::apply(ctx).await,
            _ => Err(Error::Invalid),
        }
    })
    .await
    .map_err(|_| Error::Timeout)?
}

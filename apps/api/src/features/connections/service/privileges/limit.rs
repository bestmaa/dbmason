use super::{Error, Result};
use tokio::sync::{Semaphore, SemaphorePermit};
use tokio::time::{Duration, timeout};
static ACTIVE: Semaphore = Semaphore::const_new(1);
static PENDING: Semaphore = Semaphore::const_new(4);
pub async fn enter() -> Result<SemaphorePermit<'static>> {
    let _waiting = PENDING.try_acquire().map_err(|_| Error::Busy)?;
    timeout(Duration::from_secs(2), ACTIVE.acquire()).await.map_err(|_| Error::Busy)?.map_err(|_| Error::Busy)
}

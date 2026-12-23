use super::{Error, Result};
use tokio::sync::{Semaphore, SemaphorePermit};
use tokio::time::{Duration, timeout};
static ACTIVE: [Semaphore; 2] = [const { Semaphore::const_new(1) }; 2];
static PENDING: [Semaphore; 2] = [const { Semaphore::const_new(4) }; 2];
pub async fn enter(mysql: bool) -> Result<SemaphorePermit<'static>> {
    let index = usize::from(mysql);
    let _waiting = PENDING[index].try_acquire().map_err(|_| Error::Busy)?;
    timeout(Duration::from_secs(2), ACTIVE[index].acquire())
        .await
        .map_err(|_| Error::Busy)?
        .map_err(|_| Error::Busy)
}

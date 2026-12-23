use super::identity::Error;
use tokio::{
    sync::{Semaphore, SemaphorePermit},
    time::{Duration, timeout},
};
pub struct Budget {
    total: Semaphore,
    active: Semaphore,
}
impl Budget {
    pub fn new() -> Self {
        Self { total: Semaphore::new(10), active: Semaphore::new(2) }
    }
    pub async fn enter(&self) -> Result<(SemaphorePermit<'_>, SemaphorePermit<'_>), Error> {
        let ticket = self.total.try_acquire().map_err(|_| Error::Busy)?;
        let slot = timeout(Duration::from_secs(3), self.active.acquire())
            .await
            .map_err(|_| Error::Busy)?
            .map_err(|_| Error::Busy)?;
        Ok((ticket, slot))
    }
}

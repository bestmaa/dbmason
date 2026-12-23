use super::{Control, Error, Result};
use sqlx::{AssertSqlSafe, Executor, query_scalar};
use tokio::time::{Duration, sleep};

impl Control {
    pub(super) async fn owner(&mut self) -> Result<Option<i64>> {
        Ok(query_scalar("SELECT CAST(IS_USED_LOCK(?) AS SIGNED)")
            .bind(&self.marker)
            .fetch_one(&mut self.db)
            .await?)
    }

    pub async fn stop(&mut self) -> Result<()> {
        match self.owner().await? {
            None => return Ok(()),
            Some(id) if id == self.id => {}
            Some(_) => return Err(Error::Remote),
        }
        // KILL CONNECTION accepts the verified numeric server session ID.
        let killed = self.db.execute(AssertSqlSafe(format!("KILL CONNECTION {}", self.id))).await;
        loop {
            match self.owner().await? {
                None => return Ok(()),
                Some(id) if id == self.id && killed.is_ok() => sleep(Duration::from_millis(20)).await,
                _ => return Err(Error::Remote),
            }
        }
    }
}

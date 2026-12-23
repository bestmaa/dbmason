use super::{Control, Error, MATCH, Result};
use sqlx::{AssertSqlSafe, query_scalar};

impl Control {
    pub async fn stop(&mut self) -> Result<()> {
        // The control connection uses the same restricted role and checks the live
        // marker alongside the PID while the data connection is held.
        let sql = format!(
            "SELECT pg_catalog.pg_terminate_backend(pid,500) FROM pg_catalog.pg_stat_activity WHERE {MATCH}"
        );
        let stopped: Option<bool> = query_scalar(AssertSqlSafe(sql))
            .bind(self.pid)
            .bind(&self.marker)
            .fetch_optional(&mut self.db)
            .await?;
        match stopped {
            None | Some(true) => Ok(()),
            Some(false) => Err(Error::Remote),
        }
    }
}

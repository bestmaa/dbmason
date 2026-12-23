use super::super::{Error, Result, StreamJob, Value, json};
use super::send::encode;

impl StreamJob {
    pub async fn columns(&self, columns: &[String]) -> Result<()> {
        self.publish(json!({"kind":"columns", "columns": columns})).await
    }

    pub async fn row(&self, row: &[Option<String>]) -> Result<()> {
        self.publish(json!({"kind":"rows", "rows": [row]})).await
    }

    pub(super) async fn publish(&self, event: Value) -> Result<()> {
        let bytes = encode(event)?;
        let permit = tokio::select! {
            biased;
            _ = self.cancelled() => return Err(Error::Cancelled),
            result = self.sender.reserve() => result.map_err(|_| Error::Cancelled)?,
        };
        tokio::select! {
            biased;
            _ = self.cancelled() => return Err(Error::Cancelled),
            result = self.authorize() => result?,
        }
        permit.send(bytes);
        Ok(())
    }
}

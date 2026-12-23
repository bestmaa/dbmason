use super::super::{Error, Result, StreamJob, Value};

impl StreamJob {
    pub(crate) async fn send(&self, event: Value) -> Result<()> {
        let bytes = encode(event)?;
        tokio::select! {
            biased;
            _ = self.cancelled() => Err(Error::Cancelled),
            result = self.sender.send(bytes) => result.map_err(|_| Error::Cancelled),
        }
    }

    pub(crate) async fn terminal(&self, event: Value) {
        if let Ok(bytes) = encode(event) {
            let _ = tokio::time::timeout(std::time::Duration::from_secs(1), self.sender.send(bytes)).await;
        }
    }
}

pub(super) fn encode(event: Value) -> Result<Vec<u8>> {
    let mut bytes = serde_json::to_vec(&event).map_err(|_| Error::Invalid)?;
    bytes.push(b'\n');
    Ok(bytes)
}

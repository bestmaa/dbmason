use super::{Error, Event, Result};
use serde_json::Value;

#[derive(serde::Deserialize, serde::Serialize)]
#[serde(deny_unknown_fields)]
pub struct ExportStats {
    rows: usize,
    bytes: usize,
    truncated: bool,
}

impl ExportStats {
    pub fn valid(&self) -> bool {
        self.rows <= 200 && (1..=1_048_576).contains(&self.bytes)
    }
}

impl Event {
    pub fn exported(&mut self, result: &Value) -> Result<()> {
        let counts: ExportStats = serde_json::from_value(result.clone()).map_err(|_| Error::Invalid)?;
        if self.action != "workspace.export" || !counts.valid() {
            return Err(Error::Invalid);
        }
        self.export = Some(counts);
        Ok(())
    }
}

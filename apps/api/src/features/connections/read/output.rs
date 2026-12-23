mod metadata;
mod nodes;
mod push;
use super::{Error, Result, Value, json};
pub struct Output {
    columns: Vec<String>,
    rows: Vec<Vec<Option<String>>>,
    truncated: bool,
    max: usize,
    remaining: usize,
}
impl Output {
    pub fn new(columns: Vec<String>, max: usize) -> Self {
        Self { columns, rows: vec![], truncated: false, max, remaining: 1_048_576 - 16_384 }
    }
    pub fn finish(self) -> Result<Value> {
        let value = json!({"columns":self.columns,"rows":self.rows,"truncated":self.truncated});
        if serde_json::to_vec(&value).map_err(|_| Error::Invalid)?.len() > 1_048_576 {
            return Err(Error::Invalid);
        }
        Ok(value)
    }
}

use super::super::{Result, StreamJob, Value, json};
use crate::features::connections::read::{Output, export::Export};

impl StreamJob {
    pub async fn export(&self, output: &Output, spec: &Export) -> Result<Value> {
        let file = spec.file(output)?;
        let mut start = 0;
        while start < file.text.len() {
            let mut end = (start + 16384).min(file.text.len());
            while !file.text.is_char_boundary(end) {
                end -= 1;
            }
            self.publish(json!({"kind":"chunk", "text": &file.text[start..end]})).await?;
            start = end;
        }
        Ok(json!({"rows":file.rows,"bytes":file.bytes,"truncated":file.truncated}))
    }
}

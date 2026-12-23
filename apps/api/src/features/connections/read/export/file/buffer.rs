mod append;
mod format;
use super::{Error, ExportFile, ExportFormat, Result};

pub struct Buffer {
    format: ExportFormat,
    text: String,
    rows: usize,
    max_bytes: usize,
}

impl Buffer {
    pub fn new(format: ExportFormat, columns: &[String], max_bytes: usize) -> Result<Self> {
        let text = format::header(format, columns)?;
        if text.len() + format::trailer(format, true).len() > max_bytes {
            return Err(Error::Invalid);
        }
        Ok(Self { format, text, rows: 0, max_bytes })
    }
    pub fn finish(mut self, truncated: bool) -> Result<ExportFile> {
        self.text.push_str(format::trailer(self.format, truncated));
        let bytes = self.text.len();
        if bytes > self.max_bytes {
            return Err(Error::Invalid);
        }
        Ok(ExportFile { text: self.text, bytes, rows: self.rows, truncated })
    }
}

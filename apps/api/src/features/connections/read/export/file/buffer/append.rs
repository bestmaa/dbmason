use super::{Buffer, ExportFormat, format};

impl Buffer {
    pub fn rows(&self) -> usize {
        self.rows
    }
    pub fn push(&mut self, row: &str, truncated: bool) -> bool {
        let comma = self.format == ExportFormat::Json && self.rows > 0;
        if self.text.len() + row.len() + usize::from(comma) + format::trailer(self.format, truncated).len()
            > self.max_bytes
        {
            return false;
        }
        if comma {
            self.text.push(',');
        }
        self.text.push_str(row);
        self.rows += 1;
        true
    }
}

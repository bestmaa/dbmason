use super::{Error, Output, Result};
impl Output {
    pub fn push(&mut self, mut row: Vec<Option<String>>) -> Result<bool> {
        if self.rows.len() == self.max {
            self.truncated = true;
            return Ok(false);
        }
        for text in row.iter_mut().flatten() {
            if let Some((cut, _)) = text.char_indices().nth(32768) {
                text.truncate(cut);
                self.truncated = true
            }
        }
        let size = serde_json::to_vec(&row).map_err(|_| Error::Invalid)?.len() + 1;
        if size > self.remaining {
            self.truncated = true;
            return Ok(false);
        }
        self.remaining -= size;
        self.rows.push(row);
        Ok(true)
    }
}

use super::{Error, Output, Result};
impl Output {
    pub fn push(&mut self, mut row: Vec<Option<String>>) -> Result<bool> {
        if self.rows.len() == self.max {
            return self.overflow();
        }
        let mut clipped = vec![];
        for (i, cell) in row.iter_mut().enumerate() {
            if let Some(text) = cell
                && let Some((cut, _)) = text.char_indices().nth(self.cap)
            {
                text.truncate(cut);
                clipped.push(self.rows.len() * self.columns.len() + i);
            }
        }
        let size = serde_json::to_vec(&row).map_err(|_| Error::Invalid)?.len() + 1 + clipped.len() * 6;
        if size > self.remaining {
            return self.overflow();
        }
        self.remaining -= size;
        self.track_clipped(!clipped.is_empty());
        if let Some(page) = &mut self.page {
            page.clipped.extend(clipped)
        }
        self.rows.push(row);
        Ok(true)
    }
}

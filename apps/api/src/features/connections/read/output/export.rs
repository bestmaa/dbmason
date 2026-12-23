use super::{Error, ExportKind, Output, Result};

impl Output {
    pub fn set_export_kinds(&mut self, kinds: Vec<ExportKind>) -> Result<()> {
        if kinds.len() != self.columns.len() {
            return Err(Error::Forbidden);
        }
        self.export_kinds = kinds;
        Ok(())
    }

    pub fn export_kinds(&self) -> &[ExportKind] {
        &self.export_kinds
    }

    pub fn export_rows(&self) -> &[Vec<Option<String>>] {
        &self.rows[..self.first_clipped.unwrap_or(self.rows.len())]
    }

    pub fn export_truncated(&self) -> bool {
        self.truncated
    }

    pub(super) fn track_clipped(&mut self, clipped: bool) {
        if clipped {
            self.truncated = true;
            self.first_clipped.get_or_insert(self.rows.len());
        }
    }
}

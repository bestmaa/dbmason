use super::{Error, Output, Plan, Result};
impl Output {
    pub(super) fn check_cell(&mut self, p: &Plan, key: Option<&String>) -> Result<()> {
        if p.window.cell() {
            let required = p.filter.as_ref().ok_or(Error::Forbidden)?;
            if key != Some(&required.0) {
                return Err(Error::Forbidden);
            }
            self.cell = true;
        }
        Ok(())
    }
}
impl Output {
    pub fn names(&self) -> &[String] {
        &self.columns
    }
    pub fn last_row(&self) -> Option<&[Option<String>]> {
        self.rows.last().map(Vec::as_slice)
    }
    pub fn rows(&self) -> &[Vec<Option<String>>] {
        &self.rows
    }
    pub fn key(&self) -> Option<&str> {
        self.page.as_ref()?.key.as_deref()
    }
}

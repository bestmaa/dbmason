use super::{Error, Output, Page, Plan, Result};
impl Output {
    pub fn projection(p: &Plan, visible: Vec<String>, key: Option<String>) -> Result<Self> {
        let names = p.columns(visible.clone())?;
        let mut out = Self::new(names, p.limit);
        if p.window.cell() {
            let required = p.filter.as_ref().ok_or(Error::Forbidden)?;
            if key.as_ref() != Some(&required.0) {
                return Err(Error::Forbidden);
            }
            out.cell = true;
        }
        if p.window.cell() || p.window.paged() {
            let choices = if p.window.describe() { visible } else { vec![] };
            let key = key.filter(|k| out.columns.contains(k));
            out.cap = p.window.cap();
            out.remaining -= serde_json::to_vec(&choices).map_err(|_| Error::Invalid)?.len();
            out.page = Some(Page { choices, key, ..Page::default() });
        }
        Ok(out)
    }
    pub fn names(&self) -> &[String] {
        &self.columns
    }
    pub fn key(&self) -> Option<&str> {
        self.page.as_ref()?.key.as_deref()
    }
}

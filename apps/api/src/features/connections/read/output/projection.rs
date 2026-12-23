use super::{super::browse::Search, Error, Output, Page, Plan, Result};
impl Output {
    pub fn projection(
        p: &Plan,
        visible: Vec<String>,
        key: Option<String>,
        search: Option<Search>,
    ) -> Result<Self> {
        let names = if let Some(s) = search.as_ref().filter(|_| !p.columns.is_empty()) {
            s.names(&p.columns)?
        } else {
            p.columns(visible.clone())?
        };
        let mut out = Self::new(names, p.limit);
        out.check_cell(p, key.as_ref())?;
        if p.window.cell() || p.window.paged() {
            let choices = if p.window.describe() { visible } else { vec![] };
            let key = key.filter(|k| out.columns.contains(k));
            out.cap = p.window.cap();
            out.remaining -= serde_json::to_vec(&choices).map_err(|_| Error::Invalid)?.len();
            out.page = Some(Page { choices, key, ..Page::default() });
        }
        out.prepare(search)
    }
}

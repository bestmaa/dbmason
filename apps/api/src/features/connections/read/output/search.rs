use super::{super::browse::Search, Error, Output, Result, Value, json};
impl Output {
    pub(super) fn prepare(mut self, search: Option<Search>) -> Result<Self> {
        if let Some(s) = &search {
            if !s.steps.is_empty() && s.positions(&self.columns).is_none() {
                return Err(Error::Invalid);
            }
            self.remaining -= serde_json::to_vec(&s.fields).map_err(|_| Error::Invalid)?.len() + 16384;
        }
        self.search = search;
        Ok(self)
    }
    pub(super) fn describe(&self) -> Option<Value> {
        let s = self.search.as_ref()?;
        let after = if s.stable && self.page.as_ref()?.more {
            s.next(&self.columns, self.rows.last()).unwrap_or_default()
        } else {
            vec![]
        };
        let order = s
            .order
            .iter()
            .map(|(f, desc)| format!("{} {}", f.name, if *desc { "DESC" } else { "ASC" }))
            .collect::<Vec<_>>();
        Some(json!({"fields":s.fields,"stable":s.stable,"order":order,"after":after}))
    }
}

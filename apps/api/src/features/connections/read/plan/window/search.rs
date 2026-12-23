use super::super::super::browse::Criteria;
use super::request::{Error, Page, Plan, Result};
impl Plan {
    pub(crate) fn search(page: &Page, c: &Criteria, pg: bool) -> Result<Self> {
        if !page.describe
            || c.filters.len() > 6
            || c.sort.len() > 3
            || c.after.len() > 7
            || c.filters
                .iter()
                .any(|f| f.field.len() > 32 || f.values.len() > 2 || f.values.iter().any(|v| v.len() > 256))
            || c.sort.iter().any(|s| s.field.len() > 32)
            || c.after.iter().flatten().any(|v| v.len() > 256)
        {
            return Err(Error::Invalid);
        }
        let mut p = Self::page(page, pg)?;
        p.criteria = Some(c.clone());
        Ok(p)
    }
    pub fn skip(&self) -> i64 {
        if self.criteria.as_ref().is_some_and(|c| !c.after.is_empty()) { 0 } else { self.offset as i64 }
    }
}

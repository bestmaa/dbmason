use super::super::query_identifier;
use super::{Output, Plan, Result};

impl Output {
    pub fn suggestions(truncated: bool) -> Self {
        let mut out = Self::new(vec!["schema".into(), "table".into(), "column".into()], 200);
        out.truncated = truncated;
        out
    }

    pub fn incomplete(&mut self) {
        self.truncated = true;
    }

    pub fn suggest(&mut self, plan: &Plan, columns: impl Iterator<Item = String>) -> Result<bool> {
        for column in columns.filter(|name| query_identifier(name)) {
            let row = vec![Some(plan.schema.clone()), Some(plan.table.clone()), Some(column)];
            if !self.push(row)? {
                return Ok(false);
            }
        }
        Ok(true)
    }
}

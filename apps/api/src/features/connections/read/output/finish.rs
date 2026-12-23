use super::{Error, Output, Result, Value, json};
impl Output {
    pub(super) fn overflow(&mut self) -> Result<bool> {
        self.truncated = true;
        if let Some(page) = &mut self.page {
            page.more = true
        }
        Ok(false)
    }

    pub fn finish(self) -> Result<Value> {
        if self.cell && (self.rows.len() != 1 || self.page.as_ref().is_some_and(|page| page.more)) {
            return Err(Error::Forbidden);
        }
        let search = self.describe();
        let mut value = json!({"columns":self.columns,"rows":self.rows,"truncated":self.truncated});
        if let Some(info) = search {
            value["search"] = info;
        }
        if let Some(page) = self.page {
            value["page"] = json!(page);
        }
        if serde_json::to_vec(&value).map_err(|_| Error::Invalid)?.len() > 1_048_576 {
            return Err(Error::Invalid);
        }
        Ok(value)
    }
}

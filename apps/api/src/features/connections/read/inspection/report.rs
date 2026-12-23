use super::{Error, Output, Report, Result, Value, json};
impl Report {
    pub fn legacy(self) -> Result<Value> {
        let mut rows = Vec::new();
        for link in self.links {
            for (a, b) in link.source.into_iter().zip(link.target) {
                rows.push((a, link.schema.clone(), link.table.clone(), b));
            }
        }
        let mut result = Output::metadata(true, rows)?;
        result["truncated"] = json!(self.links_incomplete);
        Ok(result)
    }
    pub(super) fn finish(self, rows: Vec<Vec<String>>) -> Result<Value> {
        let mut result = json!({"columns":["Column","Type","Nullable","Position","Default"],
          "rows":rows,"truncated":self.columns_incomplete});
        result["inspection"] = json!(self);
        if serde_json::to_vec(&result).map_err(|_| Error::Invalid)?.len() > 1_048_576 {
            return Err(Error::Invalid);
        }
        Ok(result)
    }
}

use super::super::{Error, Result, plan::check_schema, query_identifier};

#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Completion {
    pub schema: String,
    pub search: String,
}

impl Completion {
    pub fn validate(&self, pg: bool, database: &str) -> Result<()> {
        if !query_identifier(&self.schema) || self.search.chars().count() > 128 || self.search.contains('\0')
        {
            return Err(Error::Invalid);
        }
        check_schema(&self.schema, pg, database)
    }
}

use super::{Error, Plan, Result, object_name};

#[derive(Clone, PartialEq, Eq, serde::Deserialize, serde::Serialize)]
#[serde(deny_unknown_fields)]
pub struct ReportColumn {
    pub source: usize,
    pub column: String,
}

impl ReportColumn {
    pub(super) fn validate(&self, pg: bool, count: usize) -> Result<()> {
        if self.source >= count || !object_name(&self.column, pg) {
            return Err(Error::Invalid);
        }
        if !Plan::publishable(&self.column) {
            return Err(Error::Forbidden);
        }
        Ok(())
    }

    pub(super) fn label(&self) -> String {
        format!("s{}.{}", self.source + 1, self.column)
    }
}

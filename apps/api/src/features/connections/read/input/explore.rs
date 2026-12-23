use super::super::{Error, Result, object_name};
use super::Level;
#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Explore {
    pub level: Level,
    pub schema: String,
    pub search: String,
    pub offset: usize,
}
impl Explore {
    pub fn validate(&self, pg: bool) -> Result<()> {
        if self.offset > 100000 || self.search.chars().count() > 128 || self.search.contains('\0') {
            return Err(Error::Invalid);
        }
        match self.level {
            Level::Schemas if !pg => Err(Error::Invalid),
            Level::Relations if pg => object_name(&self.schema, true).then_some(()).ok_or(Error::Invalid),
            _ if self.schema.is_empty() => Ok(()),
            _ => Err(Error::Invalid),
        }
    }
}

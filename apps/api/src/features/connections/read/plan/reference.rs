use super::{Error, Plan, Result, Window, scope};
impl Plan {
    pub(super) fn record(r: &super::super::Record, pg: bool) -> Result<Self> {
        r.validate(pg)?;
        let mut p = Self::new(r.schema.clone(), r.table.clone());
        p.window = Window::Page { describe: false };
        Ok(p)
    }
    pub(super) fn related(schema: &str, table: &str, id: &str, offset: usize) -> Result<Self> {
        if id.len() != 32 || !id.bytes().all(|b| b.is_ascii_hexdigit()) {
            return Err(Error::Invalid);
        }
        let mut p = Self::new(schema.into(), table.into());
        p.offset = offset;
        Ok(p)
    }
    pub fn reference(&self, schema: &str, table: &str, pg: bool) -> Result<Self> {
        let mut p = Self::new(schema.into(), table.into());
        p.window = Window::Page { describe: false };
        p.limit = 50;
        p.offset = self.offset;
        scope::check(&p, pg, &self.schema)?;
        Ok(p)
    }
}

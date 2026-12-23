use super::{Plan, Window};
impl Plan {
    pub(super) fn rows(schema: &str, table: &str, limit: usize, offset: usize) -> Self {
        Self { limit, offset, ..Self::new(schema.into(), table.into()) }
    }
    pub(super) fn new(schema: String, table: String) -> Self {
        Self {
            window: Window::Legacy,
            criteria: None,
            schema,
            table,
            columns: vec![],
            limit: 200,
            offset: 0,
            order: None,
            filter: None,
        }
    }
}

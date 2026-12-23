use super::{Plan, Window};
impl Plan {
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

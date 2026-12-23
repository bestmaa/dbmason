use super::Operation;
impl Operation {
    pub fn action(&self) -> &'static str {
        match self {
            Self::Catalog {} => "workspace.catalog",
            Self::Query { .. } => "workspace.query",
            Self::Rows { .. } => "workspace.rows",
        }
    }
}

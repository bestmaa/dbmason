use super::Operation;
impl Operation {
    pub fn action(&self) -> &'static str {
        match self {
            Self::Structure { .. } => "workspace.structure",
            Self::Relationships { .. } => "workspace.relationships",
            Self::Explore(_) => "workspace.explore",
            Self::Catalog {} => "workspace.catalog",
            Self::Query { .. } => "workspace.query",
            Self::Rows { .. } => "workspace.rows",
        }
    }
}

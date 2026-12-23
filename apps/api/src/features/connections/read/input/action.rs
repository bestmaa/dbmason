use super::Operation;
impl Operation {
    pub fn metadata(&self) -> bool {
        matches!(
            self,
            Self::Structure { .. } | Self::Relationships { .. } | Self::Inspect { .. } | Self::Related { .. }
        )
    }
    pub fn action(&self) -> &'static str {
        match self {
            Self::Inspect { .. } => "workspace.inspect",
            Self::Related { .. } => "workspace.related",
            Self::Structure { .. } => "workspace.structure",
            Self::Relationships { .. } => "workspace.relationships",
            Self::Explore(_) => "workspace.explore",
            Self::Catalog {} => "workspace.catalog",
            Self::Query { .. } => "workspace.query",
            Self::Search { .. } => "workspace.search",
            Self::Page(_) => "workspace.page",
            Self::Cell(_) => "workspace.cell",
            Self::Rows { .. } => "workspace.rows",
        }
    }
}

use super::Operation;
impl Operation {
    pub fn action(&self) -> &'static str {
        match self {
            Self::Confirm(_) => "workspace.confirm",
            Self::Inspect { .. } => "workspace.inspect",
            Self::Related { .. } => "workspace.related",
            Self::Structure { .. } => "workspace.structure",
            Self::Relationships { .. } => "workspace.relationships",
            Self::Explore(_) => "workspace.explore",
            Self::Catalog {} => "workspace.catalog",
            Self::Completion(_) => "workspace.completion",
            Self::Query { .. } => "workspace.query",
            Self::Report(_) => "workspace.report",
            Self::ReportFields(_) => "workspace.reportFields",
            Self::Export(_) => "workspace.export",
            Self::Search { .. } => "workspace.search",
            Self::Page(_) => "workspace.page",
            Self::Cell(_) => "workspace.cell",
            Self::Rows { .. } => "workspace.rows",
        }
    }
}

pub fn valid(area: &str, op: &str) -> bool {
    match area {
        "records" => return matches!(op, "insert" | "update" | "delete" | "import"),
        "queryLibrary" => return matches!(op, "save" | "delete" | "setHistory" | "clearHistory"),
        "workspaceLocations" => return matches!(op, "setFavorite" | "clearRecent"),
        "workspace" => (),
        _ => return false,
    }
    matches!(
        op,
        "confirm"
            | "inspect"
            | "related"
            | "search"
            | "page"
            | "cell"
            | "explore"
            | "query"
            | "report"
            | "reportFields"
            | "export"
            | "catalog"
            | "completion"
            | "rows"
            | "structure"
            | "relationships"
    ) || matches!(op, "catalog.read" | "data.read" | "query.read")
}

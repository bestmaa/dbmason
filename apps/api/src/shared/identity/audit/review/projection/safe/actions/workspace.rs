pub fn valid(area: &str, op: &str) -> bool {
    if area == "queryLibrary" {
        return matches!(op, "save" | "delete" | "setHistory" | "clearHistory");
    }
    if area == "workspaceLocations" {
        return matches!(op, "setFavorite" | "clearRecent");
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

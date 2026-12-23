pub fn valid(area: &str, op: &str) -> bool {
    if area == "queryLibrary" {
        return matches!(op, "save" | "delete" | "setHistory" | "clearHistory");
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

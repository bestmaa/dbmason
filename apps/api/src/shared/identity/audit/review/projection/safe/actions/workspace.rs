pub fn valid(op: &str) -> bool {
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
            | "catalog"
            | "completion"
            | "rows"
            | "structure"
            | "relationships"
    ) || matches!(op, "catalog.read" | "data.read" | "query.read")
}

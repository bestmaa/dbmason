pub fn valid(op: &str) -> bool {
    matches!(
        op,
        "search" | "page" | "cell" | "explore" | "query" | "catalog" | "rows" | "structure" | "relationships"
    ) || matches!(op, "catalog.read" | "data.read" | "query.read")
}

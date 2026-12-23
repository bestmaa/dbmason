pub fn valid(op: &str) -> bool {
    matches!(op, "page" | "cell" | "explore" | "query" | "catalog" | "rows" | "structure" | "relationships")
        || matches!(op, "catalog.read" | "data.read" | "query.read")
}

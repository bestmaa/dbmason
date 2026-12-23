pub fn valid(op: &str) -> bool {
    matches!(op, "explore" | "query" | "catalog" | "rows" | "structure" | "relationships")
        || matches!(op, "catalog.read" | "data.read" | "query.read")
}

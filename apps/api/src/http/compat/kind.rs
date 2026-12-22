pub(super) fn convert(value: &str) -> Option<String> {
    let kind = match value {
        "table" | "partitioned-table" => "BASE TABLE",
        "view" => "VIEW",
        "foreign-table" => "FOREIGN",
        _ => return None,
    };
    Some(kind.into())
}

use super::super::json;
use super::fixture::parse;

#[test]
fn filter_and_cursor_literals_are_never_in_scope() {
    let id = "a".repeat(32);
    let source = json!({"kind":"search","page":{"schema":"public","table":"items","columns":[id],"describe":true,"limit":25,"offset":25},
        "criteria":{"filters":[{"field":id,"op":"eq","values":["private-filter-value"]}],
        "sort":[{"field":id,"direction":"asc"}],"after":["private-cursor-value"]}});
    let export = parse(source, 25, 1024);
    let scope = export.scope();
    assert!(scope.contains("items") && scope.contains("eq") && scope.contains("asc"));
    assert!(!scope.contains("private-filter-value") && !scope.contains("private-cursor-value"));
}

use super::Plan;
#[test]
fn restricted_select_rejects_other_operations() {
    for text in [
        "DELETE FROM t",
        "SELECT * FROM t; SELECT * FROM t",
        "SELECT * FROM t;;",
        "SELECT f() FROM t",
        "SELECT * FROM t INTO OUTFILE 'x'",
        "SELECT * FROM t FOR UPDATE",
        "SELECT * FROM t WHERE x=1 OR true",
        "SELECT * FROM t -- comment",
        "SELECT * FROM t ORDER BY f()",
    ] {
        assert!(Plan::parse(text, "public").is_err());
    }
}
#[test]
fn parses_projection_and_numeric_bounds() {
    let Ok(p) = Plan::parse(
        "SELECT id, total FROM public.sales WHERE id=7 ORDER BY id DESC LIMIT 10 OFFSET 3;",
        "other",
    ) else {
        panic!()
    };
    assert_eq!(p.columns, ["id", "total"]);
    assert_eq!(p.schema, "public");
    assert_eq!(p.filter, Some(("id".into(), 7)));
    assert_eq!(p.order, Some(("id".into(), true)));
    assert_eq!((p.limit, p.offset), (10, 3));
}

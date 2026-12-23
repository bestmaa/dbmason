use super::Kind;
#[test]
fn calendar_and_utc_literals() {
    for d in ["2024-02-29", "2000-02-29", "2026-12-31"] {
        assert!(Kind::Date.checked(d).is_ok())
    }
    for d in ["1900-02-29", "2024-04-31", "2025-13-01", "2024-2-009"] {
        assert!(Kind::Date.checked(d).is_err())
    }
    assert_eq!(
        Kind::Instant.checked("2024-02-29T00:00:00.001Z").ok().as_deref(),
        Some("2024-02-29 00:00:00.001")
    );
    for time in ["23:59:60", "12:00:00+03", "01:02:03.1234567"] {
        assert!(Kind::Instant.checked(&format!("2024-01-01 {time}")).is_err())
    }
}
#[test]
fn bounded_exact_values() {
    let n = format!("-{}.{}", "9".repeat(35), "5".repeat(30));
    assert!(Kind::Number.checked(&n).is_ok());
    assert!(Kind::Number.checked(&(n + "0")).is_err());
    for bad in ["NaN", "1e-8", "+1", "3.", "3.0.0", "", "--1"] {
        assert!(Kind::Number.checked(bad).is_err())
    }
    assert!(Kind::Text.checked("").is_ok());
    assert!(Kind::Text.checked(&"é".repeat(129)).is_err());
}

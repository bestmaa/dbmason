use super::{Vault, verify};

#[test]
fn sealed_factors_require_original_key_and_account() {
    let first = Vault::new(&"12".repeat(32)).ok().unwrap();
    let second = Vault::new(&"34".repeat(32)).ok().unwrap();
    let sealed = first.seal("user:1", "fixture").ok().unwrap();
    assert!(first.open("user:1", &sealed).is_ok_and(|s| s == "fixture"));
    assert!(first.open("user:2", &sealed).is_err());
    assert!(second.open("user:1", &sealed).is_err());
    assert!(first.open("user:1", &sealed.replace("v1.", "v2.")).is_err());
    assert!(first.open("user:1", "v1.YQ.YQ.YQ").is_err());
}

#[test]
fn six_digit_time_window_and_replay() {
    let secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
    for time in [29, 59, 60] {
        assert!(verify(secret.into(), "287082", -1, time).is_ok_and(|c| c == 1));
    }
    assert!(verify(secret.into(), "287082", 1, 59).is_err());
    assert!(verify(secret.into(), "287082", -1, 90).is_err());
    assert!(verify(secret.into(), "28708", -1, 59).is_err());
}

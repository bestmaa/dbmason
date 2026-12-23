use super::step;
#[test]
fn unverified_results_do_not_claim_success() {
    assert_eq!(step(false, true, None, true), "unknown");
    assert_eq!(step(true, false, None, false), "unknown");
    assert_eq!(step(false, true, Some(true), false), "unknown");
    assert_eq!(step(true, false, Some(true), true), "remaining");
    assert_eq!(step(true, true, Some(true), false), "unchanged");
    assert_eq!(step(true, false, Some(false), true), "applied");
}

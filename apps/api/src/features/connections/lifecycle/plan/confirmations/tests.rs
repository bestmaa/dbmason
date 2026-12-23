use super::review;
#[test]
fn confirmation_is_bound_to_review_and_consumed_once() {
    let Ok(Some(proof)) = review([1; 32], None) else { panic!() };
    assert!(review([2; 32], Some(&proof)).is_err());
    assert!(review([1; 32], Some(&proof)).is_err());
    let Ok(Some(proof)) = review([1; 32], None) else { panic!() };
    assert!(matches!(review([1; 32], Some(&proof)), Ok(None)));
    assert!(review([1; 32], Some(&proof)).is_err());
}

#[test]
fn expired_reviews_are_consumed_before_and_after_inspection() {
    use super::{Duration, Instant, PLANS, take, verify};
    let expired = Instant::now() - Duration::from_secs(121);
    let key = "expired-review";
    PLANS.lock().unwrap().insert(key.into(), (expired, [1; 32]));
    assert!(take(key).is_err());
    assert!(!PLANS.lock().unwrap().contains_key(key));
    assert!(verify((expired, [1; 32]), [1; 32]).is_err());
}

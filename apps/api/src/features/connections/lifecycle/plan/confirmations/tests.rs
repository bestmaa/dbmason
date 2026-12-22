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

use super::{Event, Reason, Stage};
use crate::shared::identity::Error;
#[test]
fn missing_verification_after_acknowledged_ddl_is_partial() {
    let stage = Stage::default();
    let Ok(mut event) = Event::new("lifecycle.Disable", "fixture", "mysql") else { panic!() };
    let failure = Err(Error::Timeout);
    assert!(matches!(stage.reason(&mut event, &failure), Reason::Timeout));
    stage.dispatched();
    assert!(matches!(stage.reason(&mut event, &failure), Reason::Uncertain));
    stage.applied();
    let partial = stage.reason(&mut event, &failure);
    assert!(matches!(partial, Reason::Partial));
    assert_eq!(partial.outcome(), "failed");
}

use super::*;
use crate::shared::identity::Error;
use std::sync::Arc;
#[tokio::test]
async fn jobs_are_bounded_owned_and_removed() {
    let jobs = Arc::new(Jobs::default());
    let first = jobs.register(1, "session", "mysql").unwrap_or_else(|_| panic!("register"));
    assert!(matches!(jobs.cancel(&first.id, 2, "session", "mysql"), Err(Error::Conflict)));
    assert!(matches!(jobs.cancel(&first.id, 1, "other", "mysql"), Err(Error::Conflict)));
    assert!(matches!(jobs.cancel(&first.id, 1, "session", "postgresql"), Err(Error::Conflict)));
    let others: Vec<_> = (0..9).map(|_| jobs.register(1, "session", "mysql").ok().unwrap()).collect();
    assert!(matches!(jobs.register(1, "session", "mysql"), Err(Error::Busy)));
    assert!(jobs.cancel(&first.id, 1, "session", "mysql").is_ok());
    first.signal.cancelled().await;
    first.signal.stop(Stop::Timeout);
    assert!(first.signal.reason() == Some(Stop::Cancelled));
    let id = first.id.clone();
    drop(first);
    assert!(matches!(jobs.cancel(&id, 1, "session", "mysql"), Err(Error::Conflict)));
    assert!(jobs.register(1, "session", "mysql").is_ok());
    assert_eq!(others.len(), 9);
}

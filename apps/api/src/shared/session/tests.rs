use super::{Duration, Instant, Session};

fn fresh() -> Session {
    Session { code: Some("key".into()), cookie: None, until: Instant::now() + Duration::from_secs(60) }
}

#[test]
fn single_use_and_revocation() {
    let mut session = fresh();
    assert!(session.redeem("wrong").is_none());
    let cookie = session.redeem("key").unwrap();
    assert!(session.redeem("key").is_none());
    assert!(session.allows(&cookie));
    assert!(!session.allows("key"));
    session.revoke();
    assert!(!session.allows(&cookie));
}

#[test]
fn both_secrets_expire() {
    let mut expired = fresh();
    expired.until = Instant::now();
    assert!(expired.redeem("key").is_none());
    let mut session = fresh();
    let token = session.redeem("key").unwrap();
    session.until = Instant::now();
    assert!(!session.allows(&token));
}

use super::{Duration, Error, deadline::bounded, host};
#[test]
fn allowlist_matches_only_complete_names() {
    assert!(host::allowed("one.Example.test.", "*.example.test"));
    assert!(!host::allowed("example.test", "*.example.test"));
    assert!(!host::allowed("badexample.test", "*.example.test"));
    assert!(!host::allowed("metadata.google.internal.", ""));
    assert!(!host::allowed("/var/run", ""));
}

#[tokio::test]
async fn lookup_is_bounded_and_checks_all_answers() {
    let pending = std::future::pending::<std::io::Result<std::vec::IntoIter<std::net::SocketAddr>>>();
    assert!(matches!(bounded(pending, Duration::from_millis(2)).await, Err(Error::Timeout)));
    let mixed = vec!["127.0.0.1:1".parse().unwrap(), "169.254.169.254:1".parse().unwrap()];
    assert!(matches!(
        bounded(async { Ok(mixed.into_iter()) }, Duration::from_secs(1)).await,
        Err(Error::Forbidden)
    ));
}

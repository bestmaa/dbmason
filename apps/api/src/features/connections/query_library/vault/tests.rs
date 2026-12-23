mod fixture;
use super::{Kind, Vault};

#[test]
fn encrypted_payload_binding() {
    let vault = Vault::new(&"ab".repeat(32)).ok().unwrap();
    let other = Vault::new(&"cd".repeat(32)).ok().unwrap();
    let payload = fixture::payload();
    let id = "ab".repeat(16);
    let sealed = vault.seal(1, Kind::Saved, &id, 1, &payload).ok().unwrap();
    assert_ne!(sealed, vault.seal(1, Kind::Saved, &id, 1, &payload).ok().unwrap());
    assert!(!sealed.contains(&payload.sql) && !sealed.contains(&payload.name));
    assert!(vault.open(1, Kind::Saved, &id, 1, &sealed).is_ok_and(|row| row.sql == payload.sql));
    assert!(vault.open(2, Kind::Saved, &id, 1, &sealed).is_err());
    assert!(vault.open(1, Kind::History, &id, 1, &sealed).is_err());
    assert!(vault.open(1, Kind::Saved, &"cd".repeat(16), 1, &sealed).is_err());
    assert!(vault.open(1, Kind::Saved, &id, 2, &sealed).is_err());
    assert!(other.open(1, Kind::Saved, &id, 1, &sealed).is_err());
    assert!(vault.open(1, Kind::Saved, &id, 1, "v1.YQ.YQ.YQ").is_err());
    assert!(vault.open(1, Kind::Saved, &id, 1, &sealed.replace("v1.", "v2.")).is_err());
}

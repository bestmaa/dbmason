use super::super::{Error, rows};
use super::fixture::{location, store};

#[test]
fn fifty_favorites_require_verified_owned_row_and_removal_is_idempotent() {
    let db = store();
    for i in 0..50 {
        assert!(rows::record_recent(&db, 1, &location(i), i as i64).is_ok());
        assert!(rows::set_favorite(&db, 1, &location(i), true).is_ok());
    }
    assert!(rows::set_favorite(&db, 1, &location(0), true).is_ok());
    assert!(matches!(rows::set_favorite(&db, 1, &location(60), true), Err(Error::Conflict)));
    assert!(matches!(rows::set_favorite(&db, 2, &location(0), true), Err(Error::Conflict)));
    assert!(rows::set_favorite(&db, 2, &location(0), false).is_ok());
    assert!(rows::record_recent(&db, 1, &location(50), 50).is_ok());
    assert!(matches!(rows::set_favorite(&db, 1, &location(50), true), Err(Error::Busy)));
    assert!(rows::set_favorite(&db, 1, &location(0), false).is_ok());
    assert!(rows::set_favorite(&db, 1, &location(0), false).is_ok());
    assert!(rows::set_favorite(&db, 1, &location(50), true).is_ok());
    let mine = rows::list(&db, 1).ok().unwrap();
    assert_eq!(mine["favorites"].as_array().unwrap().len(), 50);
    assert_eq!(mine["recent"].as_array().unwrap().len(), 20);
    let other = rows::list(&db, 2).ok().unwrap();
    assert!(other["favorites"].as_array().unwrap().is_empty());
    assert!(other["recent"].as_array().unwrap().is_empty());
}

use super::super::{preferences, rows};
use super::fixture::{location, store};

#[test]
fn newest_twenty_preserve_old_favorites_and_clear_is_owner_scoped() {
    let db = store();
    assert!(rows::record_recent(&db, 1, &location(0), 1).is_ok());
    assert!(rows::set_favorite(&db, 1, &location(0), true).is_ok());
    for i in 1..25 {
        assert!(rows::record_recent(&db, 1, &location(i), i as i64 + 1).is_ok());
    }
    assert!(rows::record_recent(&db, 2, &location(0), 100).is_ok());
    let list = rows::list(&db, 1).ok().unwrap();
    let recent = list["recent"].as_array().unwrap();
    assert_eq!(recent.len(), 20);
    assert_eq!(recent[0]["database"], "db_24");
    assert_eq!(recent[19]["database"], "db_05");
    assert_eq!(list["favorites"].as_array().unwrap().len(), 1);
    assert!(list["favorites"][0]["recentAt"].is_null());
    assert_eq!(preferences::epoch(&db, 1).ok(), Some(0));
    assert!(preferences::advance(&db, 1).is_ok());
    assert!(rows::clear_recent(&db, 1).is_ok());
    assert_eq!(preferences::epoch(&db, 1).ok(), Some(1));
    let list = rows::list(&db, 1).ok().unwrap();
    assert!(list["recent"].as_array().unwrap().is_empty());
    assert_eq!(list["favorites"].as_array().unwrap().len(), 1);
    assert_eq!(rows::list(&db, 2).ok().unwrap()["recent"].as_array().unwrap().len(), 1);
}

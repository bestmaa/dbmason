use super::matches;
#[test]
fn literal_and_pattern_database_names_are_distinct() {
    assert_eq!(matches(r"app\_data\%", "app_data%", false), Some(false));
    assert_eq!(matches(r"app\_data\%", "appXdata%", false), None);
    assert_eq!(matches("app_data%", "appXdata", false), Some(true));
    assert_eq!(matches("app_data%", "appXdata", true), None);
    assert_eq!(matches("app_data%", "app_data%", true), Some(false));
    assert_eq!(matches("app_%", "app界", false), Some(true));
    assert_eq!(matches("app%", "App", false), None);
}

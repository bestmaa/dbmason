use super::Summary;
pub fn classify(grants: Option<&str>) -> Summary {
    match grants {
        Some("SELECT,SHOW VIEW") => ("Read", "Direct database SELECT and SHOW VIEW match Read."),
        Some("") => {
            ("Connect", "No direct database privileges. Authentication still depends on account settings.")
        }
        Some("SELECT,INSERT,UPDATE,DELETE,SHOW VIEW") => {
            ("Write", "Direct database read and data changes match Write.")
        }
        Some(
            "SELECT,INSERT,UPDATE,DELETE,CREATE,DROP,REFERENCES,INDEX,ALTER,CREATE TEMPORARY TABLES,LOCK TABLES,CREATE VIEW,SHOW VIEW,CREATE ROUTINE,ALTER ROUTINE,EXECUTE,EVENT,TRIGGER",
        ) => ("Developer", "Direct privileges cover the full database without grant option."),
        _ => ("Custom", "Direct database privileges differ from the standard sets."),
    }
}

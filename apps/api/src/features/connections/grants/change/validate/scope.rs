use super::{Change, name};
impl Change {
    pub(super) fn scope(&self, engine: &str) -> bool {
        let pg = engine == "postgresql";
        let db = self.database.to_ascii_lowercase();
        match (self.schema.as_deref(), self.host.as_deref()) {
            (Some(s), None) if pg => {
                name(s, 63)
                    && !s.to_ascii_lowercase().starts_with("pg_")
                    && !s.eq_ignore_ascii_case("information_schema")
                    && !matches!(db.as_str(), "postgres" | "template0" | "template1")
            }
            (None, Some(h)) if engine == "mysql" => {
                (h == "%"
                    || (!h.is_empty()
                        && h.len() <= 255
                        && h.bytes()
                            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b".:-".contains(&b))))
                    && !matches!(db.as_str(), "sys" | "mysql" | "information_schema" | "performance_schema")
            }
            _ => false,
        }
    }
}

use super::Reference;
#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Privileges {
    pub connection: Reference,
    pub role: String,
    pub database: String,
    pub schema: String,
    pub relation: String,
    pub sequence: String,
}
impl Privileges {
    pub fn valid(&self) -> bool {
        let name = |n: &str| !n.is_empty() && n.len() <= 63 && !n.contains('\0');
        name(&self.role)
            && name(&self.database)
            && name(&self.schema)
            && (self.relation.is_empty() || name(&self.relation))
            && (self.sequence.is_empty() || name(&self.sequence))
            && !self.schema.to_ascii_lowercase().starts_with("pg_")
            && !self.schema.eq_ignore_ascii_case("information_schema")
            && !matches!(self.database.to_ascii_lowercase().as_str(), "postgres" | "template0" | "template1")
    }
}

use super::{Binding, Profile};
impl Binding {
    pub(super) fn valid(&self, p: &Profile) -> bool {
        let has = |s| p.rights.iter().any(|(scope, _)| *scope == s);
        (has("table") != self.table.is_empty())
            && (has("schema") != self.schema.is_empty())
            && (self.creator.is_empty() || has("futureTables"))
            && (self.sequence.is_empty() || has("sequence"))
            && (!has("schema") || !p.key.starts_with("saved-") || self.schema == "public")
    }
}

use super::{Inventory, Request, Scope, Step};
impl Inventory {
    pub fn changed(&self, r: &Request) -> bool {
        r.steps.iter().any(|step| self.direct(step) != step.wanted())
    }
    fn has(&self, key: &str, step: &Step) -> bool {
        self.rights.get(key).is_some_and(|v| v.contains(&step.right.name()))
    }
    pub fn direct(&self, s: &Step) -> bool {
        self.has(&s.key(), s)
    }
    pub fn broader(&self, s: &Step) -> bool {
        s.scope != Scope::Database && self.has("Database..", s)
            || s.scope == Scope::Column && self.has(&format!("Table.{}.", s.object), s)
    }
    pub fn advance(&mut self, s: &Step) {
        let rights = self.rights.entry(s.key()).or_default();
        if s.wanted() {
            rights.insert(s.right.name());
        } else {
            rights.remove(&s.right.name());
        }
    }
    pub fn same(&self, other: &Self) -> bool {
        self.identity == other.identity && self.stamps == other.stamps
    }
}

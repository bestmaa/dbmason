use super::{Right, Scope, Step};
impl Step {
    pub(super) fn accepted(&self, profile: bool, database: &str) -> bool {
        if self.scope == Scope::Database && database.len() + database.matches('_').count() > 64 {
            return false;
        }
        if matches!(self.right, Right::Create | Right::Alter | Right::Index)
            && (!profile || self.scope != Scope::Database || !self.wanted())
        {
            return false;
        }
        self.valid()
    }
}

use super::{Right::*, Scope::*, Step, name};
impl Step {
    pub(super) fn valid(&self) -> bool {
        if self.scope == Column {
            return name(&self.object)
                && name(&self.column)
                && matches!(self.right, Select | Insert | Update);
        }
        if !self.column.is_empty() {
            return false;
        }
        match self.scope {
            Database => self.object.is_empty() && self.right != Execute,
            Table => name(&self.object) && self.right != Execute,
            Procedure | Function => name(&self.object) && self.right == Execute,
            Column => false,
        }
    }
    pub(super) fn conflicts(&self, b: &Self) -> bool {
        self.right == b.right
            && (self.key().eq_ignore_ascii_case(&b.key())
                || self.object == b.object
                    && matches!((self.scope, b.scope), (Column, Table) | (Table, Column)))
    }
}

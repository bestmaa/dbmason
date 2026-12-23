use super::{Request, Right::*, Scope::*, Step, name};
impl Request {
    pub fn create(&self) -> bool {
        self.steps.iter().any(|s| s.scope == Database && s.right == Create && s.wanted())
    }
}
impl Step {
    pub(super) fn valid(&self) -> bool {
        let ns = self.schema.to_ascii_lowercase();
        let object = matches!(self.scope, Table | Sequence);
        let future = matches!(self.scope, FutureTables | FutureSequences);
        let schema = if self.scope == Database {
            ns.is_empty()
        } else {
            name(&ns) && !ns.starts_with("pg_") && ns != "information_schema"
        };
        let right = match self.scope {
            Database => matches!(self.right, Connect | Create),
            Schema => matches!(self.right, Usage | Create),
            Table | FutureTables => matches!(self.right, Select | Insert | Update | Delete),
            Sequence | FutureSequences => matches!(self.right, Usage | Select | Update),
        };
        schema
            && right
            && if object { name(&self.object) } else { self.object.is_empty() }
            && if future { name(&self.creator) } else { self.creator.is_empty() }
    }
}

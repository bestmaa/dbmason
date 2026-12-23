use super::{Operation, Privileges};
impl Operation {
    pub fn supports(self, target: &Privileges) -> bool {
        use Operation::*;
        match target {
            Privileges::Postgres(t) => match self {
                NextValue => !t.sequence.is_empty(),
                InsertWithSequence => !t.sequence.is_empty() && !t.relation.is_empty(),
                Select | Insert | Update | Delete => !t.relation.is_empty(),
                _ => true,
            },
            Privileges::Mysql(t) => match self {
                Login | CreateTable => true,
                Select | Insert | Update | Delete => !t.table.is_empty(),
                _ => false,
            },
        }
    }
}

use super::{Error, Privileges, Result};
pub fn account<'a>(first: &Privileges, item: &'a Privileges) -> Result<(&'a str, &'a str)> {
    match (first, item) {
        (Privileges::Postgres(a), Privileges::Postgres(b))
            if a.database == b.database
                && a.schema == b.schema
                && a.relation == b.relation
                && !b.relation.is_empty()
                && a.sequence == b.sequence =>
        {
            Ok((&b.role, ""))
        }
        (Privileges::Mysql(a), Privileges::Mysql(b))
            if a.database == b.database
                && a.table == b.table
                && !b.table.is_empty()
                && b.column.is_empty()
                && b.routine.is_empty() =>
        {
            Ok((&b.user, &b.host))
        }
        _ => Err(Error::Invalid),
    }
}

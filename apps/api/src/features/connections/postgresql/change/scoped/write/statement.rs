use super::{Scope::*, Step, ident};
pub fn build(s: &Step, database: &str, user: &str) -> String {
    let (verb, link) = if s.wanted() { ("GRANT", "TO") } else { ("REVOKE", "FROM") };
    let ns = ident(&s.schema);
    let object = ident(&s.object);
    let right = s.privilege();
    let target = ident(user);
    let kind = match s.scope {
        Database => format!("DATABASE {}", ident(database)),
        Schema => format!("SCHEMA {ns}"),
        Table => format!("TABLE {ns}.{object}"),
        Sequence => format!("SEQUENCE {ns}.{object}"),
        FutureTables | FutureSequences => {
            let creator = ident(&s.creator);
            let objects = if s.scope == FutureTables { "TABLES" } else { "SEQUENCES" };
            return format!(
                "ALTER DEFAULT PRIVILEGES FOR ROLE {creator} IN SCHEMA {ns} {verb} {right} ON {objects} {link} {target}"
            );
        }
    };
    format!("{verb} {right} ON {kind} {link} {target}")
}

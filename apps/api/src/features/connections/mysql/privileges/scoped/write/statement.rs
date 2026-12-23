use super::{Request, Scope, Step};
pub fn build(r: &Request, s: &Step) -> String {
    let (verb, link) = if s.wanted() { ("GRANT", "TO") } else { ("REVOKE", "FROM") };
    let account = format!("'{}'@'{}'", r.user, r.host);
    let mut right = s.right.name();
    let object = format!("`{}`.`{}`", r.database, s.object);
    let target = match s.scope {
        Scope::Database => format!("`{}`.*", r.database.replace('_', "\\_")),
        Scope::Table => object,
        Scope::Column => {
            right.push_str(&format!(" (`{}`)", s.column));
            object
        }
        Scope::Procedure => format!("PROCEDURE {object}"),
        Scope::Function => format!("FUNCTION {object}"),
    };
    format!("{verb} {right} ON {target} {link} {account}")
}

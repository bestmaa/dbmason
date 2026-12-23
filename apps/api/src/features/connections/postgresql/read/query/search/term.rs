use super::super::{Kind, Op, Term, quote};
pub fn render(t: &Term, args: &mut Vec<String>) -> String {
    let name = quote(&t.field.name);
    let op = match t.op {
        Op::IsNull => return format!("{name} IS NULL"),
        Op::NotNull => return format!("{name} IS NOT NULL"),
        Op::Eq => "=",
        Op::Ne => "<>",
        Op::Lt => "<",
        Op::Lte => "<=",
        Op::Gt => ">",
        Op::Gte => ">=",
        Op::Contains => "",
        Op::Day | Op::Between => return "FALSE".into(),
    };
    args.push(t.value.clone());
    let mark = format!("${}::text", args.len() + 2);
    if t.op == Op::Contains {
        return format!("pg_catalog.strpos({name},{mark})>0");
    }
    let cast = match t.field.kind {
        Kind::Number => "::numeric",
        Kind::Instant => "::timestamp",
        Kind::Date => "::date",
        _ => "",
    };
    format!("{name} {op} {mark}{cast}")
}

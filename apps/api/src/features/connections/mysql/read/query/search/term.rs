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
    if t.op == Op::Contains {
        return format!("LOCATE(?,{name})>0");
    }
    let mark = match t.field.kind {
        Kind::Number => "CAST(? AS DECIMAL(65,30))",
        Kind::Instant => "CAST(? AS DATETIME(6))",
        Kind::Date => "CAST(? AS DATE)",
        _ => "?",
    };
    format!("{name} {op} {mark}")
}

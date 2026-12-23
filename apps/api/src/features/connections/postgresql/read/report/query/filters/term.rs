use super::super::super::super::{Error, browse::Kind};
use super::super::{Result, projection::column};
use crate::features::connections::read::report::{ReportFilter, ReportFilterOp::*};

pub fn render(filter: &ReportFilter, kind: Kind, args: &mut Vec<String>) -> Result<String> {
    let field = column(&filter.field);
    let value = filter.checked(kind)?;
    let op = match filter.op {
        IsNull => return Ok(format!("{field} IS NULL")),
        NotNull => return Ok(format!("{field} IS NOT NULL")),
        Eq => "=",
        Ne => "<>",
        Lt => "<",
        Lte => "<=",
        Gt => ">",
        Gte => ">=",
    };
    args.push(value.ok_or(Error::Invalid)?);
    let cast = match kind {
        Kind::Number => "::numeric",
        Kind::Instant => "::timestamp",
        Kind::Date => "::date",
        _ => "",
    };
    Ok(format!("{field} {op} ${}::text{cast}", args.len() + 1))
}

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
    let mark = match kind {
        Kind::Number => "CAST(? AS DECIMAL(65,30))",
        Kind::Instant => "CAST(? AS DATETIME(6))",
        Kind::Date => "CAST(? AS DATE)",
        _ => "?",
    };
    Ok(format!("{field} {op} {mark}"))
}

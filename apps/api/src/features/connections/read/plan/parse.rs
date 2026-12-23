mod columns;
mod tail;
mod tokens;
use super::{Error, Plan, Result, query_identifier};
use tokens::Tokens;
impl Plan {
    pub(super) fn parse(sql: &str, default: &str) -> Result<Self> {
        if sql.chars().count() > 32768 {
            return Err(Error::Invalid);
        }
        let sql = sql.trim();
        let text =
            sql.strip_suffix(';').unwrap_or(sql).replace(',', " , ").replace('.', " . ").replace('=', " = ");
        let mut t = Tokens(text.split_ascii_whitespace().peekable());
        t.expect("SELECT")?;
        let columns = columns::parse(&mut t)?;
        t.expect("FROM")?;
        let first = t.name()?;
        let (schema, table) = if t.take(".") { (first, t.name()?) } else { (default.to_owned(), first) };
        let mut plan = Self::new(schema, table);
        plan.columns = columns;
        tail::parse(&mut t, &mut plan)?;
        Ok(plan)
    }
}

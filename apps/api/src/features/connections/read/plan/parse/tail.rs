use super::{Error, Plan, Result, Tokens};
pub fn parse(t: &mut Tokens<'_>, p: &mut Plan) -> Result<()> {
    if t.take("WHERE") {
        let column = t.name()?;
        t.expect("=")?;
        p.filter = Some((column, t.number()?))
    }
    if t.take("ORDER") {
        t.expect("BY")?;
        let column = t.name()?;
        let desc = t.take("DESC");
        if !desc {
            t.take("ASC");
        }
        p.order = Some((column, desc));
    }
    if t.take("LIMIT") {
        p.limit = t.number()?
    }
    if t.take("OFFSET") {
        p.offset = t.number()?
    }
    if t.0.next().is_some() {
        return Err(Error::Invalid);
    }
    Ok(())
}

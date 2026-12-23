use super::{Result, Tokens};
pub fn parse(t: &mut Tokens<'_>) -> Result<Vec<String>> {
    let mut columns = vec![];
    if !t.take("*") {
        loop {
            columns.push(t.name()?);
            if !t.take(",") {
                break;
            }
        }
    }
    Ok(columns)
}

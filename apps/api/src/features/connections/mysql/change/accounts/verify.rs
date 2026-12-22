use super::{Error, Kind, Result, check::State};
pub fn result(kind: Kind, before: Option<State>, after: Option<State>) -> Result<()> {
    let verified = match kind {
        Kind::DropLogin => after.is_none(),
        Kind::CreateLogin | Kind::Enable => after.is_some_and(|r| r.0 == "N" && r.2 == 0),
        Kind::Disable => after.is_some_and(|r| r.0 == "Y"),
        Kind::Rotate => after.zip(before).is_some_and(|(a, b)| a.1 != b.1),
        _ => false,
    };
    if !verified {
        return Err(Error::Remote);
    }
    Ok(())
}

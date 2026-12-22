use super::{Error, Kind, Result, check::State};
pub fn result(kind: Kind, before: Option<State>, after: Option<State>) -> Result<()> {
    let verified = match kind {
        Kind::DropLogin => after.is_none(),
        Kind::Enable | Kind::CreateLogin => after.is_some_and(|r| r.1),
        Kind::Disable => after.is_some_and(|r| !r.1),
        Kind::Rotate => after.zip(before).is_some_and(|(a, b)| a.0 == b.0 && a.3 != b.3),
        _ => false,
    };
    if !verified {
        return Err(Error::Remote);
    }
    Ok(())
}

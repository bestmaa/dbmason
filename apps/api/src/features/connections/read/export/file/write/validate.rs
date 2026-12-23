use super::super::{Error, Export, Output, Result};

pub(super) fn check(export: &Export, output: &Output) -> Result<()> {
    if !(1..=200).contains(&export.max_rows)
        || !(1024..=1_048_576).contains(&export.max_bytes)
        || output.names().is_empty()
        || output.export_kinds().len() != output.names().len()
    {
        return Err(Error::Invalid);
    }
    Ok(())
}

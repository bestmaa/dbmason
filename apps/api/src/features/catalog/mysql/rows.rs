use super::super::{Failure, types::Relation};
use crate::shared::Target;
pub(super) type Row = (String, String, String, Option<String>, Option<String>);

pub async fn list(target: &Target) -> Result<Vec<Relation>, Failure> {
    let rows = super::fetch(target).await.map_err(|_| Failure::Unavailable)?;
    Ok(rows
        .into_iter()
        .map(|(schema, name, kind, estimated_rows, size_bytes)| Relation {
            schema,
            name,
            kind,
            estimated_rows,
            size_bytes,
        })
        .collect())
}

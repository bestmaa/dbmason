mod kind;
use super::{Column, Error, Plan, Result};
pub use kind::Kind;
use sha2::{Digest, Sha256};
#[derive(Clone, serde::Serialize)]
pub struct Field {
    pub id: String,
    pub name: String,
    pub kind: Kind,
}
impl Field {
    pub fn new(p: &Plan, c: &Column) -> Self {
        let mut hash = Sha256::new();
        for part in [&p.schema, &p.table, &c.0, &c.1, &c.3] {
            hash.update(part);
            hash.update([0]);
        }
        Self { id: hex::encode(&hash.finalize()[..16]), name: c.0.clone(), kind: Kind::from_type(&c.1) }
    }
    pub fn find<'a>(fields: &'a [Self], id: &str) -> Result<&'a Self> {
        fields.iter().find(|f| f.id == id).ok_or(Error::Forbidden)
    }
}

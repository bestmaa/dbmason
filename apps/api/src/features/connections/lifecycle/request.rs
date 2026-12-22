mod kind;
use super::Reference;
pub use kind::Kind;
use serde::{Deserialize, Serialize};
#[derive(Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Change {
    pub kind: Kind,
    pub name: String,
    pub host: Option<String>,
    pub owner: Option<String>,
    #[serde(default)]
    pub connect: Vec<String>,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Request {
    pub connection: Reference,
    pub change: Change,
    pub confirm: Option<String>,
}
impl Change {
    pub fn creating(&self) -> bool {
        matches!(self.kind, Kind::CreateDatabase | Kind::CreateLogin)
    }
}

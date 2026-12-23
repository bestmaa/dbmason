use super::{Deserialize, Serialize};
#[derive(Serialize, Deserialize, PartialEq, Eq, Clone, Copy, Debug)]
#[serde(rename_all = "UPPERCASE")]
pub enum Right {
    Select,
    Insert,
    Update,
    Delete,
    Execute,
    Create,
    Alter,
    Index,
}
impl Right {
    pub fn name(self) -> String {
        format!("{self:?}").to_ascii_uppercase()
    }
}

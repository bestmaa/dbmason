use super::{Deserialize, Serialize};
#[derive(Clone, Copy, Deserialize, Serialize, Debug)]
#[serde(rename_all = "UPPERCASE")]
pub enum Right {
    Select,
    Insert,
    Update,
    Delete,
}
impl Right {
    pub fn name(self) -> String {
        format!("{self:?}").to_ascii_uppercase()
    }
}

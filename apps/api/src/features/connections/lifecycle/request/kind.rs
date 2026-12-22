use serde::{Deserialize, Serialize};
#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum Kind {
    CreateDatabase,
    CreateLogin,
    Enable,
    Disable,
    Rotate,
    DropLogin,
}

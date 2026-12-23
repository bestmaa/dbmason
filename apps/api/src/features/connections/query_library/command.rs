mod kind;
mod save;
mod validate;
use super::Target;
pub use kind::Kind;
pub use save::{Save, Version};
use serde::{Deserialize, Deserializer};

#[derive(Deserialize)]
#[serde(tag = "action", rename_all = "camelCase", rename_all_fields = "camelCase", deny_unknown_fields)]
pub enum Command {
    List { kind: Kind, offset: u32 },
    Open { kind: Kind, id: String },
    Save(Save),
    Delete { kind: Kind, id: String, version: i64 },
    Settings,
    SetHistory { enabled: bool, retention_days: u32 },
    ClearHistory,
}

pub(super) fn nullable<'de, D: Deserializer<'de>, T: Deserialize<'de>>(
    value: D,
) -> std::result::Result<Option<T>, D::Error> {
    Option::deserialize(value)
}

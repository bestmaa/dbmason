use super::super::{Error, Result};
use super::Command;

pub fn id(value: &str) -> bool {
    value.len() == 32 && value.bytes().all(|byte| byte.is_ascii_digit() || (b'a'..=b'f').contains(&byte))
}

impl Command {
    pub fn validate(&self) -> Result<()> {
        let valid = match self {
            Self::List { offset, .. } => *offset <= 100,
            Self::Open { id: value, .. } => id(value),
            Self::Delete { id: value, version, .. } => id(value) && *version > 0,
            Self::Save(save) => {
                save.previous.as_ref().is_none_or(|p| id(&p.id) && p.version > 0)
                    && save.retention_days.is_none_or(|days| (1..=365).contains(&days))
            }
            Self::SetHistory { retention_days, .. } => (1..=30).contains(retention_days),
            _ => true,
        };
        valid.then_some(()).ok_or(Error::Invalid)
    }
}

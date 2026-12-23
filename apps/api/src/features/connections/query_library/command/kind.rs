use super::super::{Error, Result};
use serde::Deserialize;

#[derive(Clone, Copy, Deserialize, Eq, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    Saved,
    History,
}

impl Kind {
    pub fn name(self) -> &'static str {
        match self {
            Self::Saved => "saved",
            Self::History => "history",
        }
    }

    pub fn parse(value: &str) -> Result<Self> {
        match value {
            "saved" => Ok(Self::Saved),
            "history" => Ok(Self::History),
            _ => Err(Error::Store),
        }
    }
}

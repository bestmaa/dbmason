use super::{Error, Result, Target};
use serde::{Deserialize, Serialize};

#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Payload {
    pub name: String,
    pub target: Target,
    pub sql: String,
}

impl Payload {
    pub fn validate(&self) -> Result<()> {
        if self.name != trimmed(&self.name) || !text(&self.name, 80) || !text(&self.sql, 32768) {
            return Err(Error::Invalid);
        }
        self.target.validate()
    }
}

fn text(value: &str, max: usize) -> bool {
    !trimmed(value).is_empty() && value.encode_utf16().count() <= max && !value.contains('\0')
}

pub fn trimmed(value: &str) -> &str {
    value.trim_matches(|c: char| c.is_whitespace() || c == '\u{feff}')
}

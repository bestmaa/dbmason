use super::Target;
use serde::Deserialize;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Version {
    pub id: String,
    pub version: i64,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Save {
    #[serde(deserialize_with = "super::nullable")]
    pub previous: Option<Version>,
    pub name: String,
    pub target: Target,
    pub sql: String,
    #[serde(deserialize_with = "super::nullable")]
    pub retention_days: Option<u32>,
}

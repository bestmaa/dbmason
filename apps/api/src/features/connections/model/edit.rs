use super::{Destination, Endpoint, Reference};

#[derive(serde::Deserialize, serde::Serialize, Clone)]
#[serde(deny_unknown_fields)]
pub struct Profile {
    pub name: String,
    pub engine: String,
    pub target: Destination,
    pub external: Option<Endpoint>,
}

#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Edit {
    pub previous: Option<Reference>,
    pub profile: Profile,
    pub replacement: Option<String>,
}

#[derive(serde::Serialize, serde::Deserialize)]
pub struct Secret {
    #[serde(flatten)]
    pub target: Destination,
    pub password: String,
}

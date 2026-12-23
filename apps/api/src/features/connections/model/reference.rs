#[derive(serde::Deserialize, Clone, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Reference {
    pub id: String,
    pub revision: String,
}

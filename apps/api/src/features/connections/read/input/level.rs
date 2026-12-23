#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Level {
    Databases,
    Schemas,
    Relations,
}

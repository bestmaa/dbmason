#[derive(serde::Deserialize, serde::Serialize, Clone, PartialEq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Endpoint {
    pub host: String,
    pub port: u16,
    pub ssl_mode: String,
}

#[derive(serde::Deserialize, serde::Serialize, Clone, PartialEq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Destination {
    pub host: String,
    pub port: u16,
    pub ssl_mode: String,
    pub database: String,
    pub username: String,
}

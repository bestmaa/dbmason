use super::Reference;
#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Mysql {
    pub connection: Reference,
    pub user: String,
    pub host: String,
    pub database: String,
    pub table: String,
    pub column: String,
    pub routine: String,
    pub routine_type: String,
}

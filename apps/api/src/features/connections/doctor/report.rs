mod status;
pub use status::Status;
mod failure;
mod session;
#[derive(Default, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Report {
    pub issue: &'static str,
    pub policy: Status,
    pub reachable: Status,
    pub certificate: Status,
    pub login: Status,
    pub database: Status,
    pub identity: Status,
    pub metadata: Status,
    pub schema: Status,
    pub usage: Status,
    pub create_schema: Status,
    pub create_table: Status,
    pub sequence: Status,
    pub writable: Status,
    pub alter: Status,
    pub insert: Status,
    pub index: Status,
    pub migration: Status,
}

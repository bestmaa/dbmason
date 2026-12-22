use serde::Serialize;

#[derive(Serialize)]
pub struct Catalog {
    pub database: String,
    pub relations: Vec<Relation>,
    pub truncated: bool,
}

#[derive(Serialize)]
pub struct Relation {
    pub schema: String,
    pub name: String,
    pub kind: String,
    #[serde(rename = "estimatedRows")]
    pub estimated_rows: Option<String>,
    #[serde(rename = "sizeBytes")]
    pub size_bytes: Option<String>,
}

pub enum Failure {
    Engine,
    Unsupported,
    Busy,
    Unavailable,
}

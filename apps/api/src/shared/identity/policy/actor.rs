mod assignment;
use serde::Serialize;
#[derive(Serialize)]
pub struct Actor {
    pub id: i64,
    pub name: String,
    pub roles: Vec<String>,
    pub enrolled: bool,
    pub catalog: bool,
    pub manage: bool,
    #[serde(rename = "canExport")]
    pub can_export: bool,
}

pub fn known(role: &str) -> bool {
    matches!(role, "owner" | "admin" | "operator" | "viewer")
}

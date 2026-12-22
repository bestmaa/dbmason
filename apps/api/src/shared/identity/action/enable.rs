#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Enrollment {
    pub password: String,
    pub challenge: String,
    pub code: String,
}

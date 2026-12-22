use serde::Deserialize;
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Change {
    pub id: i64,
    pub roles: Vec<String>,
    pub suspended: bool,
    pub password: String,
    #[serde(default)]
    pub code: String,
}
impl Change {
    pub fn valid(&self) -> bool {
        let roles = &self.roles;
        !roles.is_empty()
            && roles.len() <= 4
            && roles
                .iter()
                .enumerate()
                .all(|(i, r)| super::super::policy::known(r) && !roles[..i].contains(r))
    }
}

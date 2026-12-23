use super::{Error, Reference, Result, Secret};
mod validate;
#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Login {
    pub user: String,
    pub password: String,
}
#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Request {
    pub connection: Reference,
    pub database: String,
    pub schema: Option<String>,
    pub sequence: Option<String>,
    pub host: Option<String>,
    pub login: Option<Login>,
}
impl Request {
    pub fn select(&self, mut secret: Secret) -> Secret {
        secret.target.database = self.database.clone();
        if let Some(login) = &self.login {
            secret.target.username = login.user.clone();
            secret.password = login.password.clone();
        }
        secret
    }
}

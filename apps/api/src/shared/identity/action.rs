pub mod access;
mod enable;
mod login;
pub mod setup;
#[derive(serde::Deserialize)]
#[serde(tag = "action", rename_all = "camelCase", deny_unknown_fields)]
pub enum Action {
    Setup(setup::Registration),
    Login(login::Credentials),
    Logout,
    Create(setup::NewUser),
    Members {
        after: i64,
    },
    Access(access::Change),
    Prepare {
        password: String,
    },
    Enable(enable::Enrollment),
    Disable {
        password: String,
        code: String,
    },
    #[serde(skip)]
    Current,
    #[serde(skip)]
    Catalog,
}

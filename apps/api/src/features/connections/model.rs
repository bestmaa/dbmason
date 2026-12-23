mod address;
pub mod check;
mod edit;
mod privileges;
mod validate;
pub use address::{Destination, Endpoint};
pub use edit::{Edit, Profile, Secret};
pub use privileges::{Mysql, Postgres, Privileges};

#[derive(serde::Deserialize, Clone)]
#[serde(deny_unknown_fields)]
pub struct Reference {
    pub id: String,
    pub revision: String,
}

#[derive(serde::Deserialize)]
#[serde(tag = "action", rename_all = "camelCase", deny_unknown_fields)]
pub enum Command {
    Lifecycle(Box<super::lifecycle::Request>),
    Privileges(Box<Privileges>),
    CheckAction(Box<check::Check>),
    List,
    Save(Box<Edit>),
    Check(Reference),
    Activity(Reference),
    Remove(Reference),
    Principals(Reference),
}

mod address;
pub mod check;
mod edit;
pub mod matrix;
mod privileges;
mod validate;
pub use address::{Destination, Endpoint};
pub use edit::{Edit, Profile, Secret};
pub use privileges::{Mysql, Postgres, Privileges};

mod reference;
pub use reference::Reference;
#[derive(serde::Deserialize)]
#[serde(tag = "action", rename_all = "camelCase", deny_unknown_fields)]
pub enum Command {
    MysqlGrants(Box<super::grants::mysql_batch::Request>),
    PostgresGrants(Box<super::grants::batch::Request>),
    GrantPlan(Box<super::grants::Request>),
    Lifecycle(Box<super::lifecycle::Request>),
    Privileges(Box<Privileges>),
    Matrix(Box<matrix::Request>),
    CheckAction(Box<check::Check>),
    List,
    Save(Box<Edit>),
    Check(Reference),
    Activity(Reference),
    Remove(Reference),
    Principals(Reference),
}

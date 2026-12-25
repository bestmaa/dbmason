use super::super::{doctor, grants, lifecycle};
use super::{Edit, Privileges, Reference, check, matrix};
#[derive(serde::Deserialize)]
#[serde(tag = "action", rename_all = "camelCase", deny_unknown_fields)]
pub enum Command {
    RecordChange(Box<super::super::records::Request>),
    Doctor(Box<doctor::Request>),
    Profiles(Reference),
    Schemas(Box<grants::schemas::Request>),
    MysqlGrants(Box<grants::mysql_batch::Request>),
    PostgresGrants(Box<grants::batch::Request>),
    GrantPlan(Box<grants::Request>),
    Lifecycle(Box<lifecycle::Request>),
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

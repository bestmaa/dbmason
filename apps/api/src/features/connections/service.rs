mod activity;
mod check;
mod privileges;
mod remove;
use super::{Arc, Command, Error, Result, Store, Value, json, save, storage};
pub(super) use privileges::inspection;

pub(super) async fn dispatch(store: &Arc<Store>, token: &str, command: Command) -> Result<Value> {
    match command {
        Command::RecordChange(r) => super::records::dispatch(store, token, *r).await,
        Command::Doctor(r) => super::doctor::diagnose(store, token, *r).await,
        Command::Profiles(r) => super::grants::profiles::list(store, token, r).await,
        Command::Schemas(r) => super::grants::schemas::run(store, token, *r).await,
        Command::MysqlGrants(r) => super::grants::mysql_batch::run(store, token, *r).await,
        Command::PostgresGrants(r) => super::grants::batch::run(store, token, *r).await,
        Command::GrantPlan(r) => super::grants::run(store, token, *r).await,
        Command::Lifecycle(req) => super::lifecycle::execute(store, token, *req).await,
        Command::Privileges(req) => privileges::run(store, token, *req, None).await,
        Command::Matrix(r) => privileges::matrix::run(store, token, *r).await,
        Command::CheckAction(r) => privileges::run(store, token, r.target, Some(r.operation)).await,
        Command::List => storage::authorized_list(store, token).await,
        Command::Remove(reference) => remove::run(store, token, reference).await,
        Command::Save(edit) => save::apply(store, token, *edit).await,
        Command::Activity(reference) => activity::run(store, token, reference).await,
        Command::Check(reference) => check::run(store, token, reference, false).await,
        Command::Principals(reference) => check::run(store, token, reference, true).await,
    }
}

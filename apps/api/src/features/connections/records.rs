mod audit;
mod authorize;
mod execute;
mod grant;
mod operation;
mod request;
mod validate;
use super::{
    Arc, Error, Reference, Result, Secret, Store, Value, json, network, postgresql, read, service, storage,
};
use crate::shared::identity::{Event, Reason};
pub use execute::dispatch;
pub use operation::{Duplicates, Operation};
pub use request::Request;
use std::collections::BTreeMap;
pub type Row = BTreeMap<String, Option<String>>;
pub struct Context<'a> {
    pub store: &'a Arc<Store>,
    pub token: &'a str,
    pub request: &'a Request,
}
async fn run(ctx: &Context<'_>) -> Result<Value> {
    validate::validate(ctx.request)?;
    let login = ctx.authorize().await?;
    let _slot = service::inspection(false).await?;
    let ip = network::resolve(&login.target.host, login.target.port).await?;
    postgresql::records::transaction(ctx, ip, &login).await
}

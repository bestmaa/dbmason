use super::super::super::Secret;
use super::{Arc, Error, Privileges, Result, Store, storage};
pub enum Access {
    Full,
    Single,
    Matrix,
}
pub async fn open(store: &Arc<Store>, token: &str, req: &Privileges, access: Access) -> Result<Secret> {
    let reference = req.reference().clone();
    let engine = req.engine();
    store
        .authorized(token, move |db, actor| {
            let allowed = match access {
                Access::Full => actor.manage,
                Access::Single => actor.catalog,
                Access::Matrix => true,
            };
            allowed.then_some(()).ok_or(Error::Forbidden)?;
            let row = storage::load(db, &reference)?;
            if row.profile.engine != engine {
                return Err(Error::Invalid);
            }
            row.open()
        })
        .await
}

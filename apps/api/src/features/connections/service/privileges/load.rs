use super::super::super::Secret;
use super::{Arc, Error, Privileges, Result, Store, storage};
pub async fn open(store: &Arc<Store>, token: &str, req: &Privileges, check: bool) -> Result<Secret> {
    let reference = req.reference().clone();
    let engine = req.engine();
    store
        .authorized(token, move |db, actor| {
            (actor.manage || (check && actor.catalog)).then_some(()).ok_or(Error::Forbidden)?;
            let row = storage::load(db, &reference)?;
            if row.profile.engine != engine {
                return Err(Error::Invalid);
            }
            row.open()
        })
        .await
}

mod expand;
use super::{Arc, Binding, Error, Profile, Result, Store, Value, catalog, json};
pub async fn check<T: serde::Serialize>(
    store: &Arc<Store>,
    token: &str,
    engine: &str,
    reference: &Option<Binding>,
    steps: &T,
) -> Result<()> {
    let Some(binding) = reference.clone() else { return Ok(()) };
    let engine = engine.to_owned();
    let actual = json!(steps);
    store
        .authorized(token, move |db, actor| {
            if !actor.manage {
                return Err(Error::Forbidden);
            }
            let entry = catalog::load::rows(db, &engine)?
                .into_iter()
                .take(67)
                .find(|p| p.key == binding.key && p.revision == binding.revision)
                .ok_or(Error::Conflict)?;
            (binding.valid(&entry) && actual == binding.steps(entry, &engine))
                .then_some(())
                .ok_or(Error::Invalid)
        })
        .await
}

use super::{App, Error, Result};

pub async fn cancel(app: &App, token: &str, engine: &str, id: &str) -> Result<()> {
    if id.len() != 32 || !id.bytes().all(|c| c.is_ascii_hexdigit()) {
        return Err(Error::Invalid);
    }
    let store = app.store.as_ref().ok_or(Error::Denied)?;
    let actor = store.authorized(token, |_, actor| Ok(actor.id)).await?;
    app.jobs.cancel(id, actor, token, engine)
}

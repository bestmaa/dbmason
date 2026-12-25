use super::{Context, Error, Result, Secret, grant, storage};
impl Context<'_> {
    pub async fn authorize(&self) -> Result<Secret> {
        let r = self.request;
        let ids = grant::actors(r)?;
        let reference = r.connection.clone();
        let mut target = self
            .store
            .authorized(self.token, move |db, actor| {
                if !actor.manage || !ids.contains(&actor.id) {
                    return Err(Error::Forbidden);
                }
                let record = storage::load(db, &reference)?;
                if record.profile.engine != "postgresql" || record.profile.target.ssl_mode != "verify-full" {
                    return Err(Error::Forbidden);
                }
                Ok(record.profile.target)
            })
            .await?;
        if target.username == r.user {
            return Err(Error::Forbidden);
        }
        target.username.clone_from(&r.user);
        target.database.clone_from(&r.database);
        Ok(Secret { target, password: r.password.clone() })
    }
}

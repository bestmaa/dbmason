use super::{Context, Error, Result, authorize, json, scoped};
impl Context<'_> {
    pub async fn check(&self) -> Result<()> {
        let fresh = authorize::load(self.store, self.token, &self.request.connection).await?;
        if fresh.actor != self.session.actor || fresh.engine != "mysql" {
            return Err(Error::Conflict);
        }
        let r = self.request;
        super::super::super::profiles::check(self.store, self.token, &fresh.engine, &r.profile, &r.steps)
            .await
    }
    pub fn digest(&self, state: &scoped::Inventory) -> [u8; 32] {
        let r = self.request;
        let fields = json!([
            "mysql-grants",
            self.token,
            self.session.actor,
            self.ip,
            (&r.connection.id, &r.connection.revision),
            r.database,
            r.user,
            r.host,
            (&r.profile, &r.steps),
            state
        ]);
        openssl::sha::sha256(fields.to_string().as_bytes())
    }
}

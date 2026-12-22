use super::{Action, Connection, Error, Reply, Result, Store, account, fresh, policy, proof};

impl Store {
    pub(super) fn dispatch(&self, db: &Connection, digest: [u8; 32], action: Action) -> Result<Reply> {
        match action {
            Action::Setup(input) => {
                super::bootstrap::authorize(db, &input.key, self.setup)?;
                account::owner::setup(db, &input.name, &input.email, &input.password)
            }
            Action::Login(input) => proof::login(db, &self.vault, &input.email, &input.password, &input.code),
            Action::Logout => {
                db.execute("DELETE FROM sessions WHERE token_digest=?", [digest])?;
                Ok(Reply::Clear)
            }
            Action::Current => {
                let user = policy::resolve(db, &digest)?;
                Ok(Reply::Data(serde_json::json!({"mode":"account","setup":fresh(db)?,"user":user})))
            }
            other => {
                let actor = policy::resolve(db, &digest)?.ok_or(Error::Denied)?;
                account::apply(db, &self.vault, actor, &digest, other)
            }
        }
    }
}

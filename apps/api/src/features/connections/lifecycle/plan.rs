mod confirmations;
use super::{Context, Error, Result, Value, json, storage};
use openssl::sha::sha256;
impl Context<'_> {
    pub async fn preview(&self, state: &Value) -> Result<Option<Value>> {
        let r = self.request;
        let fields = json!([self.token, self.ip, r.connection.id, r.connection.revision, r.change, state]);
        let digest = sha256(fields.to_string().as_bytes());
        let reference = r.connection.clone();
        self.store
            .authorized(self.token, move |db, actor| {
                if !actor.manage {
                    return Err(Error::Forbidden);
                }
                storage::load(db, &reference)?;
                Ok(())
            })
            .await?;
        let proof = confirmations::review(digest, r.confirm.as_deref())?;
        Ok(proof.map(|proof| json!({"status":"preview","change":r.change,"proof":proof})))
    }
}
pub fn blocked(reasons: Vec<String>) -> Value {
    json!({"status":"blocked","dependencies":reasons})
}
pub fn verified(password: Option<String>) -> Value {
    json!({"status":"verified","oneTimePassword":password})
}

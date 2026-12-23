mod action;
use super::{Action, Connection, Event, Reason, Reply, Result, Store, policy};
use openssl::sha::sha256;
impl Store {
    pub(in crate::shared::identity) fn audited(
        &self,
        db: &Connection,
        key: [u8; 32],
        action: Action,
    ) -> Result<Result<Reply>> {
        let Some(mut event) = action.event(db, &key)? else {
            return Ok(self.dispatch(db, key, action));
        };
        event.append(db, Reason::Requested)?;
        db.execute_batch("SAVEPOINT account_action")?;
        let result = self.dispatch(db, key, action);
        if !matches!(result, Ok(_) | Err(super::Error::Attempt)) {
            db.execute_batch("ROLLBACK TO account_action")?;
        }
        db.execute_batch("RELEASE account_action")?;
        if let Ok(Reply::Session(token)) = &result {
            event.actor = policy::resolve(db, &sha256(token.as_bytes()))?.ok_or(super::Error::Store)?.id;
        }
        event.append(db, Reason::from_result(&result))?;
        Ok(result)
    }
}

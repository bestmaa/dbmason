use super::{Connection, Event, Reason, Result};

impl Event {
    pub fn local<T>(
        mut self,
        db: &Connection,
        actor: i64,
        work: impl FnOnce() -> Result<T>,
    ) -> Result<Result<T>> {
        self.actor = actor;
        self.append(db, Reason::Requested)?;
        db.execute_batch("SAVEPOINT library_action")?;
        let result = work();
        if result.is_err() {
            db.execute_batch("ROLLBACK TO library_action")?;
        }
        db.execute_batch("RELEASE library_action")?;
        self.append(db, Reason::from_result(&result))?;
        Ok(result)
    }
}

use super::{Connection, Error, Event, Reason, Result};
use rusqlite::params;
use serde_json::json;
impl Event {
    pub(super) fn append(&self, db: &Connection, reason: Reason) -> Result<()> {
        let sql = "INSERT INTO audit_events
        (request_id,action,outcome,target,actor_id,connection_id,message,duration_ms,created_at,updated_at)
        VALUES(?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)";
        let mut message = json!({"engine":self.engine,"reason":reason,"plan":self.plan});
        if let Some(stats) = &self.export {
            message["export"] = json!(stats);
        }
        let elapsed = self.start.elapsed().as_secs_f64() * 1000.;
        let args = params![
            self.id,
            self.action,
            reason.outcome(),
            self.target,
            self.actor,
            self.connection,
            message.to_string(),
            elapsed
        ];
        (db.execute(sql, args)? == 1).then_some(()).ok_or(Error::Store)
    }
}

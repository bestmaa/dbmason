use super::{Connection, Payload, Result, Value, json, row::Record};

impl Record {
    pub fn metadata(&self, db: &Connection, payload: &Payload) -> Result<Value> {
        Ok(json!({ "id":self.id, "version":self.version, "name":payload.name,
            "target":payload.target, "createdAt":self.created_at, "updatedAt":self.updated_at,
            "expiresAt":self.expires_at, "requiresRetarget":payload.target.requires_retarget(db)? }))
    }
}

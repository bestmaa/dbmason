use super::Record;

impl Record {
    pub fn new(id: String, now: i64, expires_at: Option<i64>) -> Self {
        Self { id, version: 1, envelope: String::new(), created_at: now, updated_at: now, expires_at }
    }
}

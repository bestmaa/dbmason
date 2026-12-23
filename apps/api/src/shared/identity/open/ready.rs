use super::Store;
impl Store {
    pub fn ready(&self) -> bool {
        let Ok(db) = self.db.lock() else { return false };
        db.query_row("SELECT version=1 FROM migration_history", [], |r| r.get::<_, bool>(0)).unwrap_or(false)
    }
}

use super::Actor;
impl Actor {
    pub fn may_assign(
        &self,
        db: &rusqlite::Connection,
        id: i64,
        roles: &[String],
    ) -> super::super::Result<()> {
        if self.roles.iter().any(|r| r == "owner") {
            return Ok(());
        }
        let protected: bool = db.query_row(
            "SELECT EXISTS(SELECT 1 FROM user_roles WHERE user_id=? AND role='owner')",
            [id],
            |row| row.get(0),
        )?;
        if !self.manage || protected || roles.iter().any(|r| r == "owner") {
            return Err(super::super::Error::Forbidden);
        }
        Ok(())
    }
}

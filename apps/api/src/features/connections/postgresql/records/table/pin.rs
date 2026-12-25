use super::{Db, Error, Request, Result, Table};
impl Table {
    pub async fn pin_existing(&self, db: &mut Db, r: &Request, versions: &[Option<String>]) -> Result<()> {
        if r.operation != super::Operation::Import || !versions.iter().any(Option::is_some) {
            return Ok(());
        }
        let can_lock: bool = sqlx::query_scalar("SELECT has_any_column_privilege($1::text,'UPDATE')")
            .bind(&self.name)
            .fetch_one(&mut *db)
            .await?;
        if !can_lock {
            return Err(Error::Forbidden);
        }
        if r.confirm.is_some() {
            for (row, version) in r.rows.iter().zip(versions) {
                let Some(expected) = version else { continue };
                let actual = self.load(db, row, true).await?;
                if actual.as_ref().is_none_or(|(data, id)| data != row || id != expected) {
                    return Err(Error::Conflict);
                }
            }
        }
        Ok(())
    }
}

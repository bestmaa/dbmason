use super::{AssertSqlSafe, Db, Error, Operation, Result, Row, Table, quote};
impl Table {
    pub async fn apply(&self, db: &mut Db, row: &Row, op: Operation) -> Result<&'static str> {
        let (args, insert, filters, updates) = self.params(row);
        let names = self.columns.iter().map(|c| quote(&c.0)).collect::<Vec<_>>().join(",");
        let predicate = filters.join(" AND ");
        let name = &self.name;
        let (sql, status) = match op {
            Operation::Delete => (format!("DELETE FROM ONLY {name} WHERE {predicate}"), "deleted"),
            Operation::Update => {
                (format!("UPDATE ONLY {name} SET {} WHERE {predicate}", updates.join(",")), "updated")
            }
            _ => (format!("INSERT INTO {name} ({names}) VALUES ({})", insert.join(",")), "inserted"),
        };
        let query = args.into_iter().fold(sqlx::query(AssertSqlSafe(sql)), |q, v| q.bind(v));
        let changed = query.execute(&mut *db).await.map_err(|_| Error::Conflict)?;
        if changed.rows_affected() != 1 {
            return Err(Error::Conflict);
        }
        let after = self.load(db, row, false).await?;
        if after.as_ref().map(|(data, _)| data) != (op != Operation::Delete).then_some(row) {
            return Err(Error::Conflict);
        }
        Ok(status)
    }
}

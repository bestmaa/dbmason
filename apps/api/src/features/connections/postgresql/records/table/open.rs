use super::{AssertSqlSafe, Column, Db, Error, Operation, Request, Result, Table, query_as, quote};
impl Table {
    pub async fn open(db: &mut Db, r: &Request) -> Result<Self> {
        let privilege = Self::privilege(r.operation);
        let name = format!("{}.{}", quote(&r.schema), quote(&r.table));
        // Only ordinary tables are eligible. Check again while holding the relation lock.
        let metadata = || {
            query_as::<_, Column>(include_str!("../columns.sql"))
                .bind(&r.schema)
                .bind(&r.table)
                .bind(privilege)
        };
        let columns = metadata().fetch_all(&mut *db).await?;
        Self::check(&columns)?;
        let mode = Self::lock_mode(r);
        let lock = format!("LOCK TABLE ONLY {name} IN {mode} MODE");
        sqlx::query(AssertSqlSafe(lock)).execute(&mut *db).await?;
        if columns != metadata().fetch_all(&mut *db).await? {
            return Err(Error::Conflict);
        }
        let keys: Vec<_> = columns.iter().filter(|c| c.3).map(|c| c.0.clone()).collect();
        if keys.is_empty() || (r.operation == Operation::Update && keys.len() == columns.len()) {
            return Err(Error::Invalid);
        }
        Ok(Self { name, columns, keys })
    }
}

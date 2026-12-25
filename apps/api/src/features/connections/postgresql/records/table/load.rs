use super::{AssertSqlSafe, Db, Error, Result, Row, Table, query_as};
impl Table {
    pub async fn load(&self, db: &mut Db, row: &Row, pin: bool) -> Result<Option<(Row, String)>> {
        let key = self.key(row);
        let (args, _, filters, _) = self.params(&key);
        let fields = self.fields();
        let lock = if pin { " FOR SHARE" } else { "" };
        let sql = format!(
            "SELECT ARRAY[{fields}],xmin::text||':'||ctid::text FROM ONLY {} WHERE {} LIMIT 2{lock}",
            self.name,
            filters.join(" AND ")
        );
        let mut query = query_as::<_, (Vec<Option<String>>, String)>(AssertSqlSafe(sql));
        for value in args {
            query = query.bind(value)
        }
        let mut found = query.fetch_all(db).await?;
        if found.len() > 1 {
            return Err(Error::Conflict);
        }
        let Some((values, version)) = found.pop() else { return Ok(None) };
        let data = self.columns.iter().map(|c| c.0.clone()).zip(values).collect();
        if !self.valid(&data, false) {
            return Err(Error::Forbidden);
        }
        Ok(Some((data, version)))
    }
}

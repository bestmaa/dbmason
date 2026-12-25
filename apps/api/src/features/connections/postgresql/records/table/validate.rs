use super::{Db, Error, Request, Result, Row, Table};
impl Table {
    pub async fn recheck(&self, db: &mut Db, r: &Request) -> Result<()> {
        if Self::open(db, r).await?.columns != self.columns {
            return Err(Error::Conflict);
        }
        Ok(())
    }
    pub fn valid(&self, row: &Row, delete: bool) -> bool {
        let expected = if delete { self.keys.len() } else { self.columns.len() };
        row.len() == expected
            && self.columns.iter().filter(|c| !delete || c.3).all(|c| match row.get(&c.0) {
                Some(Some(v)) if c.1 == 23 => v.parse::<i32>().is_ok_and(|n| n.to_string() == *v),
                Some(Some(v)) => v.len() <= 1024 && !v.contains('\0'),
                Some(None) => !c.2 && !c.3,
                None => false,
            })
    }
    pub fn key(&self, row: &Row) -> Row {
        self.keys.iter().map(|k| (k.clone(), row[k].clone())).collect()
    }
}

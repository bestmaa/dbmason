mod predicate;
use super::super::super::{AssertSqlSafe, Output, failure, query::quote};
use super::{Db, Error, Plan, Record, Result, Value, columns, contains, key, qualified};
pub async fn verify(
    db: &mut Db,
    p: &Plan,
    visible: Vec<columns::Column>,
    r: &Record,
    mut tests: Vec<String>,
) -> Result<Value> {
    if !r.columns.iter().all(|n| contains(&visible, n)) {
        return Err(Error::Forbidden);
    }
    let key = key::single(db, p).await?;
    let args = predicate::build(&mut tests, r, key);
    let sql = format!("SELECT 1 FROM ONLY {} dst WHERE {} LIMIT 1", qualified(p), tests.join(" AND "));
    let query = sqlx::query(AssertSqlSafe(sql)).persistent(false);
    let query = args.into_iter().fold(query, |query, value| query.bind(value));
    if query.fetch_optional(db).await.map_err(failure::map)?.is_none() {
        return Err(Error::Forbidden);
    }
    Output::new(vec![], 1).finish()
}

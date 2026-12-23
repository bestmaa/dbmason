mod matches;
use super::super::{Error, Record, inspection::contains, key};
use super::{Db, Plan, Result, Value, columns, links, qualified, statement};
pub async fn run(db: &mut Db, p: &Plan, visible: Vec<columns::Column>, r: &Record) -> Result<Value> {
    key::normalize(db).await?;
    if r.relation.is_empty() {
        return matches::verify(db, p, visible, r, vec![]).await;
    }
    let report = links::load(db, p, &visible).await?;
    let link = report.links.iter().find(|l| l.id == r.relation).ok_or(Error::Forbidden)?;
    let target = p.reference(&link.schema, &link.table, true)?;
    let granted = columns::locked(db, &target, &qualified(&target)).await?;
    if !link.target.iter().all(|n| contains(&granted, n)) {
        return Err(Error::Forbidden);
    }
    let predicate = statement::predicate(qualified(p), link);
    matches::verify(db, &target, granted, r, vec![predicate]).await
}

use super::super::{Error, Output, fetch, inspection::contains};
use super::{Db, Plan, Report, Result, Value, columns, qualified};
pub async fn run(db: &mut Db, p: &Plan, report: Report, id: &str) -> Result<Value> {
    super::super::key::normalize(db).await?;
    let link = report.links.iter().find(|l| l.id == id).ok_or(Error::Forbidden)?;
    let target = p.reference(&link.schema, &link.table, true)?;
    let dest = qualified(&target);
    let visible = columns::locked(db, &target, &dest).await?;
    if !link.target.iter().all(|n| contains(&visible, n)) {
        return Err(Error::Forbidden);
    }
    let names = visible.into_iter().map(|r| r.0).collect();
    let out = Output::projection(&target, names, None, None)?;
    let sql = super::statement::build(qualified(p), dest, link, &out);
    fetch::execute(db, &target, out, sql, vec![]).await
}

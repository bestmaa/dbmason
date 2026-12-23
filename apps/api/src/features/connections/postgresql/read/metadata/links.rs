use super::super::{Error, inspection::Pair};
use super::{Db, Plan, Report, Result, columns, query_as};
pub async fn load(db: &mut Db, p: &Plan, visible: &[columns::Column]) -> Result<Report> {
    let pairs: Vec<Pair> =
        query_as(include_str!("links.sql")).bind(&p.schema).bind(&p.table).fetch_all(&mut *db).await?;

    let mut report = Report::default();
    let mut cache = std::collections::HashMap::new();
    for link in report.candidates(p, visible, &pairs) {
        let key = (link.schema.clone(), link.table.clone());
        if let std::collections::hash_map::Entry::Vacant(entry) = cache.entry(key.clone()) {
            let access = match p.reference(&key.0, &key.1, true) {
                Ok(plan) => columns::visible(db, &plan).await,
                Err(e) => Err(e),
            };
            entry.insert(match access {
                Ok(cols) => cols,
                Err(Error::Forbidden | Error::Invalid) => vec![],
                Err(e) => return Err(e),
            });
        }
        report.allow(link, &cache[&key]);
    }
    Ok(report)
}

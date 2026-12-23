use super::{BTreeMap, BTreeSet, Db, Request, Result, Scope, Step, build, objects, rights};
pub async fn collect(
    db: &mut Db,
    r: &Request,
    s: &Step,
    map: &mut BTreeMap<String, BTreeSet<String>>,
) -> Result<()> {
    if s.scope == Scope::Database {
        return Ok(());
    }
    let obj = objects::read(db, &build(r, s)).await?;
    let key = match s.scope {
        Scope::Column => {
            map.insert(format!("Table.{}.", s.object), rights(&obj["table"])?);
            "column"
        }
        Scope::Table => "table",
        _ => "routine",
    };
    map.insert(s.key(), rights(&obj[key])?);
    Ok(())
}

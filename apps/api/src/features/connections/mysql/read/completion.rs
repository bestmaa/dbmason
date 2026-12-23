mod verify;
use super::{Completion, Db, Error, Output, Plan, Result, Value, query_identifier, query_scalar};
const CANDIDATES: &str = include_str!("completion.sql");

pub async fn run(db: &mut Db, request: &Completion) -> Result<Value> {
    let candidates: Vec<String> = query_scalar(CANDIDATES).bind(&request.search).fetch_all(&mut *db).await?;
    let mut out = Output::suggestions(candidates.len() > 25);
    for table in candidates.into_iter().take(25).filter(|name| query_identifier(name)) {
        let plan = Plan::new(request.schema.clone(), table);
        match verify::names(db, &plan).await {
            Ok(names) => {
                if !out.suggest(&plan, names.into_iter())? {
                    break;
                }
            }
            Err(Error::Forbidden) => {}
            Err(Error::Invalid) => out.incomplete(),
            Err(error) => return Err(error),
        }
    }
    out.finish()
}

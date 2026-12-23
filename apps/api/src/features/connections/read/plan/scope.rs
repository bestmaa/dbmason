use super::{Error, Plan, Result, identifier};
pub fn check(plan: &Plan, pg: bool, database: &str) -> Result<()> {
    let schema = plan.schema.to_ascii_lowercase();
    if !identifier(&plan.schema)
        || !identifier(&plan.table)
        || (pg && (plan.schema.len() > 63 || plan.table.len() > 63))
        || plan.columns.len() > 32
        || !(1..=200).contains(&plan.limit)
        || plan.offset > 100000
    {
        return Err(Error::Invalid);
    }
    if (pg && (schema == "information_schema" || schema.starts_with("pg_")))
        || (!pg && plan.schema != database)
    {
        return Err(Error::Forbidden);
    }
    Ok(())
}

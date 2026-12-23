use super::{Error, Plan, Result};
pub fn check(plan: &Plan, pg: bool, database: &str) -> Result<()> {
    if !object_name(&plan.table, pg)
        || plan.columns.len() > 32
        || !(1..=200).contains(&plan.limit)
        || plan.offset > 100000
    {
        return Err(Error::Invalid);
    }
    check_schema(&plan.schema, pg, database)
}
pub fn check_schema(value: &str, pg: bool, database: &str) -> Result<()> {
    if !object_name(value, pg) {
        return Err(Error::Invalid);
    }
    let schema = value.to_ascii_lowercase();
    if (pg && (schema == "information_schema" || schema.starts_with("pg_"))) || (!pg && value != database) {
        return Err(Error::Forbidden);
    }
    Ok(())
}
pub fn object_name(value: &str, pg: bool) -> bool {
    !value.is_empty()
        && !value.contains('\0')
        && if pg { value.len() <= 63 } else { value.chars().count() <= 64 }
}

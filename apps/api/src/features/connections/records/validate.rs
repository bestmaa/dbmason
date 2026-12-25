use super::{Duplicates, Error, Operation, Request, Result, read};
pub fn validate(r: &Request) -> Result<()> {
    read::validate_target("postgresql", &r.database, &r.user, None)?;
    if r.password.is_empty()
        || r.password.contains('\0')
        || r.password.len() > 4096
        || ![&r.schema, &r.table].iter().all(|s| read::query_identifier(s) && s.len() <= 63)
        || r.schema.to_lowercase().starts_with("pg_")
        || r.schema.eq_ignore_ascii_case("information_schema")
        || !(1..=25).contains(&r.rows.len())
        || (r.operation != Operation::Import && (r.rows.len() != 1 || r.duplicates != Duplicates::Reject))
        || r.confirm.as_ref().is_some_and(|c| c.len() != 64 || !c.bytes().all(|b| b.is_ascii_hexdigit()))
    {
        return Err(Error::Invalid);
    }
    Ok(())
}

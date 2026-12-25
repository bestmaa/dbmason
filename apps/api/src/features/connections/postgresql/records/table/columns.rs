use super::Operation;
use super::{Column, Error, Plan, Result, Table, query_identifier};
pub(super) fn quote(s: &str) -> String {
    format!("\"{s}\"")
}
impl Table {
    pub(super) fn privilege(op: Operation) -> &'static str {
        match op {
            Operation::Delete => "DELETE",
            Operation::Update => "UPDATE",
            _ => "INSERT",
        }
    }
    pub(super) fn check(columns: &[Column]) -> Result<()> {
        if !(1..=16).contains(&columns.len())
            || columns.iter().any(|c| !c.5 || !query_identifier(&c.0) || !Plan::publishable(&c.0))
        {
            return Err(Error::Forbidden);
        }
        Ok(())
    }
    pub(super) fn fields(&self) -> String {
        self.columns.iter().map(|c|{
            let name=quote(&c.0);
            format!("CASE WHEN octet_length({name}::text)<=1024 THEN {name}::text WHEN {name} IS NULL THEN NULL ELSE repeat('!',1025) END")
        }).collect::<Vec<_>>().join(",")
    }
}

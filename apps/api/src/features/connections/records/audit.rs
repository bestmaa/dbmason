use super::{Event, Operation, Request, Result, json};
pub fn start(r: &Request) -> Result<Event> {
    let action = match r.operation {
        Operation::Insert => "records.insert",
        Operation::Update => "records.update",
        Operation::Delete => "records.delete",
        Operation::Import => "records.import",
    };
    let mut event = Event::new(
        action,
        &json!([r.connection.id, r.database, r.schema, r.table]).to_string(),
        "postgresql",
    )?;
    if let Some(proof) = &r.confirm {
        event.link(proof)
    }
    Ok(event)
}

use super::super::super::Payload;
use super::super::super::Target;
use super::{Result, read};

pub(super) fn build(engine: &str, request: &read::Request, sql: &str) -> Result<Payload> {
    let target = Target {
        connection: request.connection.clone(),
        engine: engine.into(),
        database: request.database.clone(),
        user: request.user.clone(),
        host: request.host.clone(),
    };
    let payload = Payload { name: "Query history".into(), target, sql: sql.into() };
    payload.validate()?;
    Ok(payload)
}

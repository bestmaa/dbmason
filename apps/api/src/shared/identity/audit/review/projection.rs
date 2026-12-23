mod safe;
use super::{Reason, Value, fingerprint, json};
use rusqlite::{Result, Row};
pub fn row(r: &Row<'_>) -> Result<Value> {
    let msg = r.get::<_, Option<String>>("message")?;
    let meta = msg.as_deref().and_then(safe::metadata);
    let id = r.get::<_, String>("request_id")?;
    let target = r.get::<_, String>("target")?;
    let action = r.get::<_, String>("action")?;
    let request = if safe::hex(&id, 32) { id } else { fingerprint(&id) };
    let reference = if meta.is_some() && safe::hex(&target, 64) { target } else { fingerprint(&target) };
    let missing = r.get::<_, bool>("missing")?;
    Ok(json!({
        "id": r.get::<_,i64>("id")?, "requestId":request,
        "action":safe::action(&action), "actorId":r.get::<_,i64>("actor_id")?,
        "connectionId":r.get::<_,Option<i64>>("connection_id")?, "target":reference,
        "at":r.get::<_,Option<String>>("at_utc")?, "outcome":r.get::<_,String>("outcome")?,
        "durationMs":r.get::<_,Option<f64>>("duration_ms")?, "missing":missing,
        "engine":meta.as_ref().map_or("unknown",|m|m.engine.as_str()),
        "plan":meta.as_ref().and_then(|m|m.plan.as_deref()),
        "export":meta.as_ref().and_then(|m|m.export.as_ref()).filter(|_| action=="workspace.export"),
        "reason":meta.map(|m|m.reason)
    }))
}

use super::{Evidence, Value, lookup};
pub fn check(rows: &[Value]) -> Evidence {
    let usage = lookup::check(rows, "sequence", "USAGE");
    let update = lookup::check(rows, "sequence", "UPDATE");
    let met = match (usage.met, update.met) {
        (Some(true), _) | (_, Some(true)) => Some(true),
        (Some(false), Some(false)) => Some(false),
        _ => None,
    };
    let reason = match (usage.met, update.met) {
        (Some(true), _) => "USAGE available",
        (_, Some(true)) => "UPDATE available",
        (Some(false), Some(false)) => "Neither privilege available",
        _ => "Sequence not visible or unsupported",
    };
    let detail = format!("{reason}. USAGE from {}. UPDATE from {}", usage.source, update.source);
    Evidence::new("sequence USAGE or UPDATE", met, detail)
}

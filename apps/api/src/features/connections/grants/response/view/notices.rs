use super::{Change, Inventory};
pub fn list(c: &Change, s: &Inventory) -> Vec<&'static str> {
    let mut warnings = vec!["Review only. No grants have been changed."];
    if c.host.as_deref() == Some("%") {
        warnings.push("The account host can match remote clients.");
    }
    if s.broader.contains(&c.right.name()) {
        warnings.push(
            "A broader grant also supplies this right. Removing a table grant cannot remove that access.",
        );
    }
    if c.right.name() == "INSERT" && c.schema.is_some() {
        warnings.push("Sequence privileges for generated values must be checked separately.");
    }
    warnings
}

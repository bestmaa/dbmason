use super::Command::*;
use super::{Command, Reference, Result};
type Target<'a> = (&'static str, Option<&'a Reference>, &'a str);
pub fn classify(command: &Command) -> Result<Option<Target<'_>>> {
    let target = match command {
        RecordChange(_) | Schemas(_) | MysqlGrants(_) | PostgresGrants(_) | Lifecycle(_) | GrantPlan(_) => {
            return Ok(None);
        }
        Privileges(r) => ("inventory.privileges", Some(r.reference()), r.engine()),
        Matrix(r) => ("inventory.matrix", Some(r.first()?.reference()), r.first()?.engine()),
        CheckAction(r) => ("inventory.checkAction", Some(r.target.reference()), r.target.engine()),
        Doctor(r) => ("connections.doctor", Some(&r.connection), "control"),
        Profiles(r) => ("permissions.profiles", Some(r), "control"),
        List => ("connections.list", None, "control"),
        Save(edit) => ("connections.save", edit.previous.as_ref(), edit.profile.engine.as_str()),
        Remove(r) => ("connections.remove", Some(r), "unknown"),
        Activity(r) => ("connections.activity", Some(r), "unknown"),
        Check(r) => ("connections.check", Some(r), "unknown"),
        Principals(r) => ("connections.principals", Some(r), "unknown"),
    };
    Ok(Some(target))
}

use super::{Action, Connection, Event, Result, policy};
impl Action {
    pub(super) fn event(&self, db: &Connection, key: &[u8; 32]) -> Result<Option<Event>> {
        let name = match self {
            Self::Current | Self::Catalog => return Ok(None),
            Self::Setup(_) => "identity.setup",
            Self::Login(_) => "identity.login",
            Self::Logout => "identity.logout",
            Self::Create(_) => "identity.create",
            Self::Members { .. } => "identity.members",
            Self::Access(_) => "identity.access",
            Self::Prepare { .. } => "identity.prepare",
            Self::Enable(_) => "identity.enable",
            Self::Disable { .. } => "identity.disable",
        };
        let actor = match self {
            Self::Setup(_) | Self::Login(_) => 0,
            _ => policy::resolve(db, key)?.map_or(0, |a| a.id),
        };
        let target = if let Self::Access(c) = self { c.id } else { actor };
        let mut event = Event::new(name, &format!("user/{target}"), "control")?;
        event.actor = actor;
        Ok(Some(event))
    }
}

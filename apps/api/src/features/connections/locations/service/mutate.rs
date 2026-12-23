use super::super::{Command, Connection, Error, Result, Value, json, preferences, rows};
use crate::shared::identity::Event;

pub fn run(db: &Connection, owner: i64, command: Command) -> Result<Result<Value>> {
    match command {
        Command::SetFavorite { location, enabled } => {
            location.validate()?;
            let target = json!([location.connection, location.database, enabled]).to_string();
            Event::new("workspaceLocations.setFavorite", &target, "control")?.local(db, owner, || {
                location.live(db, None)?;
                rows::set_favorite(db, owner, &location, enabled)?;
                rows::list(db, owner)
            })
        }
        Command::ClearRecent {} => {
            Event::new("workspaceLocations.clearRecent", "recent", "control")?.local(db, owner, || {
                preferences::advance(db, owner)?;
                rows::clear_recent(db, owner)?;
                rows::list(db, owner)
            })
        }
        _ => Err(Error::Invalid),
    }
}

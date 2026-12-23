use super::Location;

#[derive(serde::Deserialize)]
#[serde(tag = "action", rename_all = "camelCase", deny_unknown_fields)]
pub enum Command {
    List {},
    SetFavorite { location: Location, enabled: bool },
    ClearRecent {},
}

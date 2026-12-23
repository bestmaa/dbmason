mod evidence;
pub use evidence::{dependencies, rights};
mod input;
pub use input::target;
mod inspect;
use super::{Change, Db, Error, Mysql, Result};
pub use inspect::check;
use serde_json::Value;
pub fn validate(user: &Value, db: &Value, table: &Value) -> Result<()> {
    if db["wildcard"] != false
        || user["restricted"] != false
        || user["global"] != ""
        || table["visibleTable"] != true
    {
        return Err(Error::Forbidden);
    }
    Ok(())
}

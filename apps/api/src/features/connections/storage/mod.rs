mod authorized;
mod read;
pub use authorized::authorized_list;
mod vault;
mod view;
mod write;
use super::{Connection, Destination, Endpoint, Error, Profile, Reference, Result, Secret, Value, json};
pub use read::{list, load, preflight};
pub use write::{persist, remove};

pub struct Record {
    pub id: String,
    pub profile: Profile,
    pub envelope: String,
}
impl Record {
    fn revision(&self) -> Result<String> {
        let encoded =
            serde_json::to_vec(&(&self.id, &self.profile, &self.envelope)).map_err(|_| Error::Store)?;
        Ok(hex::encode(openssl::sha::sha256(&encoded)))
    }
    pub fn open(&self) -> Result<Secret> {
        let secret = vault::open(&self.id, &self.envelope)?;
        if secret.target != self.profile.target {
            return Err(Error::Store);
        }
        Ok(secret)
    }
}

mod decode;
mod encode;
#[cfg(test)]
mod tests;
mod verify;
use super::{Error, Kind, Payload, Result};
use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD as B64};
pub use verify::preflight;

pub struct Vault([u8; 32]);

impl Vault {
    fn new(source: &str) -> Result<Self> {
        let mut key = [0; 32];
        hex::decode_to_slice(source, &mut key).map_err(|_| Error::Store)?;
        let hkdf = hkdf::Hkdf::<sha2::Sha256>::new(Some(b"dbmason:query-library:v1"), &key);
        let mut derived = [0; 32];
        hkdf.expand(b"query-item-encryption", &mut derived).map_err(|_| Error::Store)?;
        Ok(Self(derived))
    }

    pub fn load() -> Result<Self> {
        Self::new(&std::env::var("CONNECTION_ENCRYPTION_KEY").map_err(|_| Error::Store)?)
    }
}

fn aad(owner: i64, kind: Kind, id: &str, version: i64) -> String {
    format!("dbmason:query-library:v1:{}:{owner}:{id}:{version}", kind.name())
}

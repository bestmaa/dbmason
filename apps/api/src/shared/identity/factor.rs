mod open;
mod preflight;
mod recovery;
mod seal;
mod totp;
use super::{Error, Result};
pub use totp::{generate, verify};
pub struct Vault {
    encryption: [u8; 32],
    recovery: [u8; 32],
}

impl Vault {
    pub fn new(key: &str) -> Result<Self> {
        let mut master = [0; 32];
        hex::decode_to_slice(key, &mut master).map_err(|_| Error::Store)?;
        let keys = hkdf::Hkdf::<sha2::Sha256>::new(Some(b"dbmason:two-factor:v1"), &master);
        let mut vault = Self { encryption: [0; 32], recovery: [0; 32] };
        keys.expand(b"totp-encryption", &mut vault.encryption).map_err(|_| Error::Store)?;
        keys.expand(b"recovery-codes", &mut vault.recovery).map_err(|_| Error::Store)?;
        Ok(vault)
    }
}

#[cfg(test)]
mod tests;

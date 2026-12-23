use super::{B64, Engine, Error, Kind, Payload, Result, Vault, aad};
use openssl::symm::{Cipher, encrypt_aead};

impl Vault {
    pub fn seal(&self, owner: i64, kind: Kind, id: &str, version: i64, payload: &Payload) -> Result<String> {
        payload.validate()?;
        let bytes = serde_json::to_vec(payload).map_err(|_| Error::Store)?;
        if bytes.len() > 262144 {
            return Err(Error::Invalid);
        }
        let mut iv = [0; 12];
        getrandom::fill(&mut iv).map_err(|_| Error::Store)?;
        let mut tag = [0; 16];
        let data = encrypt_aead(
            Cipher::aes_256_gcm(),
            &self.0,
            Some(&iv),
            aad(owner, kind, id, version).as_bytes(),
            &bytes,
            &mut tag,
        )
        .map_err(|_| Error::Store)?;
        Ok(format!("v1.{}.{}.{}", B64.encode(iv), B64.encode(tag), B64.encode(data)))
    }
}

use super::{B64, Engine, Error, Kind, Payload, Result, Vault, aad};
use openssl::symm::{Cipher, decrypt_aead};

impl Vault {
    pub fn open(&self, owner: i64, kind: Kind, id: &str, version: i64, input: &str) -> Result<Payload> {
        if input.len() > 350000 {
            return Err(Error::Store);
        }
        let parts: Vec<_> = input.split('.').collect();
        let ["v1", iv, tag, body] = parts.as_slice() else { return Err(Error::Store) };
        let decode = |value: &str| B64.decode(value).map_err(|_| Error::Store);
        let (iv, tag, body) = (decode(iv)?, decode(tag)?, decode(body)?);
        if iv.len() != 12 || tag.len() != 16 || body.len() > 262144 {
            return Err(Error::Store);
        }
        let bytes = decrypt_aead(
            Cipher::aes_256_gcm(),
            &self.0,
            Some(&iv),
            aad(owner, kind, id, version).as_bytes(),
            &body,
            &tag,
        )
        .map_err(|_| Error::Store)?;
        let payload: Payload = serde_json::from_slice(&bytes).map_err(|_| Error::Store)?;
        payload.validate().map_err(|_| Error::Store)?;
        Ok(payload)
    }
}

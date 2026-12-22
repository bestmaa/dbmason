use super::{B64, Cipher, Engine, Error, Result, Secret, key};
use openssl::symm::decrypt_aead;
pub fn open(id: &str, envelope: &str) -> Result<Secret> {
    let parts: Vec<_> = envelope.split('.').collect();
    let ["v1", iv, tag, body] = parts.as_slice() else { return Err(Error::Store) };
    let decode = |v: &str| B64.decode(v).map_err(|_| Error::Store);
    let (iv, tag) = (decode(iv)?, decode(tag)?);
    if iv.len() != 12 || tag.len() != 16 {
        return Err(Error::Store);
    }
    let aad = format!("db-control:connection:{id}");
    let bytes = decrypt_aead(Cipher::aes_256_gcm(), &key()?, Some(&iv), aad.as_bytes(), &decode(body)?, &tag)
        .map_err(|_| Error::Store)?;
    serde_json::from_slice(&bytes).map_err(|_| Error::Store)
}

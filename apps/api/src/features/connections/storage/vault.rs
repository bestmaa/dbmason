mod decode;
use super::{Error, Result, Secret};
use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD as B64};
pub use decode::open;
use openssl::{
    rand::rand_bytes,
    symm::{Cipher, encrypt_aead},
};

fn key() -> Result<[u8; 32]> {
    let mut key = [0; 32];
    let input = std::env::var("CONNECTION_ENCRYPTION_KEY").map_err(|_| Error::Store)?;
    hex::decode_to_slice(input, key.as_mut()).map_err(|_| Error::Store)?;
    Ok(key)
}
pub fn seal(id: &str, secret: &Secret) -> Result<String> {
    let mut iv = [0; 12];
    rand_bytes(&mut iv).map_err(|_| Error::Store)?;
    let aad = format!("db-control:connection:{id}");
    let bytes = serde_json::to_vec(secret).map_err(|_| Error::Store)?;
    let mut tag = [0; 16];
    let data = encrypt_aead(Cipher::aes_256_gcm(), &key()?, Some(&iv), aad.as_bytes(), &bytes, &mut tag)
        .map_err(|_| Error::Store)?;
    Ok(format!("v1.{}.{}.{}", B64.encode(iv), B64.encode(tag), B64.encode(data)))
}

use super::{Error, Result};
use base64::{Engine, engine::general_purpose::STANDARD};
use openssl::{hash::MessageDigest, pkcs5::pbkdf2_hmac, pkey::PKey, sha::sha256, sign::Signer};
fn mac(key: &[u8], label: &[u8]) -> Result<Vec<u8>> {
    let key = PKey::hmac(key).map_err(|_| Error::Store)?;
    Signer::new(MessageDigest::sha256(), &key)
        .and_then(|mut s| s.sign_oneshot_to_vec(label))
        .map_err(|_| Error::Store)
}
pub fn generate() -> Result<(String, String)> {
    let mut bytes = [0; 40];
    getrandom::fill(&mut bytes).map_err(|_| Error::Store)?;
    let password = hex::encode(&bytes[..24]);
    let salt = &bytes[24..];
    let mut salted = [0; 32];
    pbkdf2_hmac(password.as_bytes(), salt, 4096, MessageDigest::sha256(), &mut salted)
        .map_err(|_| Error::Store)?;
    let stored = STANDARD.encode(sha256(&mac(&salted, b"Client Key")?));
    let server = STANDARD.encode(mac(&salted, b"Server Key")?);
    let salt = STANDARD.encode(salt);
    Ok((password, format!("SCRAM-SHA-256$4096:{salt}${stored}:{server}")))
}

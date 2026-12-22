use super::{Error, Result};
use openssl::{hash::MessageDigest, pkcs5::pbkdf2_hmac};
use subtle::ConstantTimeEq;
pub fn verify(password: &str, encoded: &str, salt: Option<&str>) -> Result<bool> {
    let (iterations, len, digest) = if let Some(raw) = encoded.strip_prefix("pbkdf2-sha256-100k-v1:") {
        (100_000, 32, raw)
    } else if let Some(raw) = encoded.strip_prefix("pbkdf2-sha256-v1:") {
        (600_000, 32, raw)
    } else {
        (25_000, 512, encoded)
    };
    let expected = hex::decode(digest).map_err(|_| Error::Store)?;
    let mut output = vec![0; len];
    pbkdf2_hmac(
        password.as_bytes(),
        salt.ok_or(Error::Store)?.as_bytes(),
        iterations,
        MessageDigest::sha256(),
        &mut output,
    )
    .map_err(|_| Error::Store)?;
    Ok(output.ct_eq(&expected).into())
}

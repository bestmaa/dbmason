mod legacy;
use super::{Error, Result, random};
use argon2::{Argon2, PasswordHash, PasswordHasher, PasswordVerifier, password_hash::SaltString};
pub fn hash(password: &str) -> Result<String> {
    let salt = SaltString::encode_b64(&random::<16>()?).map_err(|_| Error::Store)?;
    Argon2::default()
        .hash_password(password.as_bytes(), &salt)
        .map(|value| value.to_string())
        .map_err(|_| Error::Store)
}

pub fn verify(password: &str, encoded: &str, salt: Option<&str>, format: &str) -> Result<bool> {
    if format == "argon2id" && encoded.starts_with("$argon2id$") {
        let parsed = PasswordHash::new(encoded).map_err(|_| Error::Store)?;
        return Ok(Argon2::default().verify_password(password.as_bytes(), &parsed).is_ok());
    }
    if format != "payload" {
        return Err(Error::Store);
    }
    legacy::verify(password, encoded, salt)
}

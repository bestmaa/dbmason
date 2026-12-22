use super::super::{Error, Result, random};
use subtle::ConstantTimeEq;
use totp_rs::{Algorithm, Secret, TOTP};
pub fn generate() -> Result<String> {
    Ok(Secret::Raw(random::<20>()?.to_vec()).to_encoded().to_string())
}

pub fn verify(secret: String, code: &str, last: i64, now: i64) -> Result<i64> {
    let bytes = Secret::Encoded(secret).to_bytes().map_err(|_| Error::Store)?;
    let totp = TOTP::new(Algorithm::SHA1, 6, 1, 30, bytes).map_err(|_| Error::Store)?;
    let supplied = code.split_whitespace().collect::<String>();
    let current = now / 30;
    for counter in [current, current - 1, current + 1] {
        if counter < 0 {
            continue;
        }
        let expected = totp.generate(counter as u64 * 30);
        if counter > last && bool::from(supplied.as_bytes().ct_eq(expected.as_bytes())) {
            return Ok(counter);
        }
    }
    Err(Error::Denied)
}

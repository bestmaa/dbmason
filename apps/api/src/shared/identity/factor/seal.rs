use super::super::random;
use super::{Error, Result, Vault};
use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD as B64};
use openssl::symm::{Cipher, encrypt_aead};
impl Vault {
    pub fn seal(&self, binding: &str, secret: &str) -> Result<String> {
        let iv = random::<12>()?;
        let mut tag = [0; 16];
        let aad = format!("dbmason:two-factor:totp:{binding}");
        let data = encrypt_aead(
            Cipher::aes_256_gcm(),
            &self.encryption,
            Some(&iv),
            aad.as_bytes(),
            secret.as_bytes(),
            &mut tag,
        )
        .map_err(|_| Error::Store)?;
        Ok(format!("v1.{}.{}.{}", B64.encode(iv), B64.encode(tag), B64.encode(data)))
    }
}

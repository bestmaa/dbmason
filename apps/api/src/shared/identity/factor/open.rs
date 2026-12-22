use super::{Error, Result, Vault};
use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD as B64};
use openssl::symm::{Cipher, decrypt_aead};
impl Vault {
    pub fn open(&self, binding: &str, input: &str) -> Result<String> {
        let parts = input.split('.').collect::<Vec<_>>();
        let ["v1", iv, tag, data] = parts.as_slice() else { return Err(Error::Denied) };
        let decode = |value: &str| B64.decode(value).map_err(|_| Error::Denied);
        let (iv, tag) = (decode(iv)?, decode(tag)?);
        if iv.len() != 12 || tag.len() != 16 {
            return Err(Error::Denied);
        }
        let aad = format!("dbmason:two-factor:totp:{binding}");
        let bytes = decrypt_aead(
            Cipher::aes_256_gcm(),
            &self.encryption,
            Some(&iv),
            aad.as_bytes(),
            &decode(data)?,
            &tag,
        )
        .map_err(|_| Error::Denied)?;
        String::from_utf8(bytes).map_err(|_| Error::Denied)
    }
}

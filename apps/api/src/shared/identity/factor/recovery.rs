use super::{Error, Result, Vault};
use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD as B64};
use openssl::{hash::MessageDigest, pkey::PKey, sign::Signer};
impl Vault {
    pub fn recovery_hash(&self, code: &str) -> Result<String> {
        let normalized: String = code
            .chars()
            .filter(|c| !c.is_whitespace() && *c != '-')
            .map(|c| c.to_ascii_uppercase())
            .collect();
        if normalized.len() != 20 || !normalized.bytes().all(|c| c.is_ascii_alphanumeric()) {
            return Err(Error::Denied);
        }
        let key = PKey::hmac(&self.recovery).map_err(|_| Error::Store)?;
        let mut signer = Signer::new(MessageDigest::sha256(), &key).map_err(|_| Error::Store)?;
        let value = signer.sign_oneshot_to_vec(normalized.as_bytes()).map_err(|_| Error::Store)?;
        Ok(B64.encode(value))
    }
}

use super::{Error, Result};
pub fn generate() -> Result<String> {
    let mut id = [0u8; 16];
    getrandom::fill(&mut id).map_err(|_| Error::Store)?;
    id[6] = id[6] & 15 | 64;
    id[8] = id[8] & 63 | 128;
    let s = hex::encode(id);
    Ok(format!("{}-{}-{}-{}-{}", &s[..8], &s[8..12], &s[12..16], &s[16..20], &s[20..]))
}

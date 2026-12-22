use super::{Duration, Instant, Session};
impl Session {
    pub fn start() -> std::io::Result<Self> {
        let code = std::env::var("DBMASON_LAUNCH_KEY").unwrap_or_default();
        if code.len() != 64 || !code.bytes().all(|b| b.is_ascii_hexdigit()) {
            return Err(std::io::Error::other("Supply a fresh 32-byte hex launch key"));
        }
        Ok(Self { code: Some(code), cookie: None, until: Instant::now() + Duration::from_secs(300) })
    }
}

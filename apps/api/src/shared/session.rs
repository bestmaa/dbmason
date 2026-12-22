mod start;
mod verify;
use std::time::{Duration, Instant};
use subtle::ConstantTimeEq;
pub struct Session {
    code: Option<String>,
    cookie: Option<String>,
    until: Instant,
}
impl Session {
    pub fn redeem(&mut self, key: &str) -> Option<String> {
        if Instant::now() >= self.until
            || self.code.as_ref()?.as_bytes().ct_eq(key.as_bytes()).unwrap_u8() != 1
        {
            return None;
        }
        let mut bytes = [0; 32];
        getrandom::fill(&mut bytes).ok()?;
        let cookie = bytes.iter().map(|b| format!("{b:02x}")).collect::<String>();
        self.code = None;
        self.until = Instant::now() + Duration::from_secs(900);
        self.cookie = Some(cookie.clone());
        Some(cookie)
    }
}

#[cfg(test)]
mod tests;

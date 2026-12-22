use super::{ConstantTimeEq, Instant, Session};
impl Session {
    pub fn allows(&self, value: &str) -> bool {
        Instant::now() < self.until
            && self.cookie.as_ref().is_some_and(|s| bool::from(s.as_bytes().ct_eq(value.as_bytes())))
    }
    pub fn revoke(&mut self) {
        self.cookie = None;
    }
}

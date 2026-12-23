mod date;
mod instant;
use super::{Error, Kind, Result};
impl Kind {
    pub fn checked(self, v: &str) -> Result<String> {
        let ok = match self {
            Self::Text => v.len() <= 256 && !v.contains('\0'),
            Self::Number => decimal(v),
            Self::Date => date::valid(v),
            Self::Instant => return instant::parse(v).ok_or(Error::Invalid),
            Self::Other => false,
        };
        if ok { Ok(v.to_owned()) } else { Err(Error::Invalid) }
    }
}
fn decimal(v: &str) -> bool {
    let digits = v.strip_prefix('-').unwrap_or(v);
    let valid = |s: &str, n: usize| !s.is_empty() && s.len() <= n && s.bytes().all(|b| b.is_ascii_digit());
    match digits.split_once('.') {
        None => valid(digits, 35),
        Some((whole, frac)) => valid(whole, 35) && valid(frac, 30),
    }
}

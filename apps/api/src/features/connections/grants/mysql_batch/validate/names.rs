pub fn name(s: &str) -> bool {
    !s.is_empty() && s.len() <= 64 && s.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_')
}
pub fn valid_host(h: &str) -> bool {
    h == "%"
        || (!h.is_empty()
            && h.len() <= 255
            && h.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b".:-".contains(&b)))
}

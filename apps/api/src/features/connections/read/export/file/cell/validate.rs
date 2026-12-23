use super::{Error, Result};

pub fn native(text: &str) -> Result<&str> {
    // Parse one complete JSON document without converting its numbers or object keys.
    serde_json::from_str::<serde::de::IgnoredAny>(text).map_err(|_| Error::Invalid)?;
    Ok(text)
}

pub fn number(text: &str) -> Result<&str> {
    if !text.as_bytes().first().is_some_and(|b| b.is_ascii_digit() || *b == b'-')
        || !text.bytes().all(|b| b.is_ascii_digit() || matches!(b, b'-' | b'+' | b'.' | b'e' | b'E'))
    {
        return Err(Error::Invalid);
    }
    native(text)
}

pub fn boolean(text: &str) -> Result<&str> {
    matches!(text, "true" | "false").then_some(text).ok_or(Error::Invalid)
}

pub fn nonfinite(text: &str) -> bool {
    matches!(text, "NaN" | "Infinity" | "-Infinity")
}

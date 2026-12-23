use axum::http::uri::Authority;
pub fn valid(url: &str) -> bool {
    let Some((scheme, host)) = url.split_once("://") else { return false };
    let Ok(authority) = host.parse::<Authority>() else { return false };
    let name = authority.host();
    if host.contains('@')
        || host.contains(':') && authority.port_u16().is_none_or(|p| p == 0)
        || name.len() > 253
        || !name.split('.').all(|label| {
            !label.is_empty()
                && label.len() <= 63
                && !label.starts_with('-')
                && !label.ends_with('-')
                && label.bytes().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == b'-')
        })
    {
        return false;
    }
    scheme == "https" || scheme == "http" && name == "127.0.0.1"
}

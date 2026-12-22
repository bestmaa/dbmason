use super::valid_host;
pub fn allowed(name: &str, allow: &str) -> bool {
    if !valid_host(name) {
        return false;
    }
    let host = name.trim_end_matches('.').to_ascii_lowercase();
    if matches!(host.as_str(), "metadata" | "instance-data" | "metadata.google.internal") {
        return false;
    }
    allow.trim().is_empty()
        || allow.split(',').any(|item| {
            let entry = item.trim().trim_end_matches('.').to_ascii_lowercase();
            if let Some(suffix) = entry.strip_prefix("*.") {
                !suffix.is_empty() && host.ends_with(&format!(".{suffix}"))
            } else {
                entry == host
            }
        })
}

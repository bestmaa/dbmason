pub fn identifier(value: &str) -> bool {
    !value.is_empty()
        && value.len() <= 64
        && value.bytes().all(|b| b.is_ascii_alphanumeric() || b"_-".contains(&b))
}

pub fn query_identifier(value: &str) -> bool {
    identifier(value) && !value.contains('-')
}

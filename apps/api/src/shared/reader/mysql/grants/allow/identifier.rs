pub fn quoted(s: &str) -> bool {
    s.len() > 2
        && s.starts_with('`')
        && s.ends_with('`')
        && !s[1..s.len() - 1].replace("``", "").contains('`')
}

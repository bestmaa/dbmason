pub fn text(value: &str) -> String {
    let guard = if formula_like(value) { "'" } else { "" };
    format!("\"{guard}{}\"", value.replace('"', "\"\""))
}

fn formula_like(value: &str) -> bool {
    for c in value.chars() {
        if c.is_control() {
            return true;
        }
        if c.is_whitespace() || matches!(c, '\u{feff}' | '\u{200b}') {
            continue;
        }
        return matches!(c, '=' | '+' | '-' | '@' | '＝' | '＋' | '－' | '＠');
    }
    false
}

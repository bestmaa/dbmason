#[cfg(test)]
mod tests;
pub fn matches(pattern: &str, database: &str, literal: bool) -> Option<bool> {
    if literal {
        return (pattern == database).then_some(false);
    }
    let text: Vec<_> = database.chars().collect();
    let mut prev = vec![false; text.len() + 1];
    prev[0] = true;
    let mut broad = false;
    let mut tokens = pattern.chars();
    while let Some(c) = tokens.next() {
        let mut next = vec![false; text.len() + 1];
        broad |= matches!(c, '%' | '_');
        let ch = if c == '\\' { tokens.next()? } else { c };
        next[0] = prev[0] && c == '%';
        for (i, item) in text.iter().enumerate() {
            next[i + 1] = match c {
                '%' => next[i] || prev[i + 1],
                '_' => prev[i],
                _ => prev[i] && *item == ch,
            };
        }
        prev = next;
    }
    prev[text.len()].then_some(broad)
}

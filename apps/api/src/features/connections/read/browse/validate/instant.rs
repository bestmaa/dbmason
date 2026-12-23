use super::date;
pub fn parse(v: &str) -> Option<String> {
    if !v.is_ascii() || !date::valid(v.get(..10)?) || !matches!(v.as_bytes().get(10)?, b'T' | b' ') {
        return None;
    }
    let time = v.get(11..)?;
    let time = time.strip_suffix("Z").or_else(|| time.strip_suffix("+00")).unwrap_or(time);
    let clock = if let Some((seconds, micros)) = time.split_once('.') {
        if !(1..=6).contains(&micros.len()) || !micros.bytes().all(|b| b.is_ascii_digit()) {
            return None;
        }
        seconds
    } else {
        time
    };
    let mut parts = clock.split(':');
    for bound in [24, 60, 60] {
        let text = parts.next()?;
        if text.len() != 2 || !text.bytes().all(|b| b.is_ascii_digit()) || text.parse::<u8>().ok()? >= bound {
            return None;
        }
    }
    if parts.next().is_some() {
        return None;
    }
    Some(format!("{} {time}", &v[..10]))
}

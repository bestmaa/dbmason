pub fn valid(v: &str) -> bool {
    if v.len() != 10 || !v.is_ascii() {
        return false;
    }
    let mut parts = v.split('-');
    let mut next = |width| {
        parts
            .next()
            .filter(|s| s.len() == width && s.bytes().all(|b| b.is_ascii_digit()))
            .and_then(|s| s.parse::<u32>().ok())
    };
    let (Some(y), Some(m), Some(d)) = (next(4), next(2), next(2)) else { return false };
    let leap = y % 4 == 0 && (y % 100 != 0 || y % 400 == 0);
    let max = match m {
        2 if leap => 29,
        2 => 28,
        4 | 6 | 9 | 11 => 30,
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        _ => 0,
    };
    y >= 1000 && d >= 1 && d <= max
}

use super::Output;
impl Output {
    pub fn new(columns: Vec<String>, max: usize) -> Self {
        Self {
            columns,
            rows: vec![],
            truncated: false,
            max,
            remaining: 1_048_576 - 16_384,
            cap: 32768,
            page: None,
            cell: false,
            export_kinds: vec![],
            first_clipped: None,
            search: None,
        }
    }
}

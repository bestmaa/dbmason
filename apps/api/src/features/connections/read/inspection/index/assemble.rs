use super::{Column, Index, IndexPart, Plan, Report, contains};
impl Report {
    pub fn indexes(&mut self, visible: &[Column], parts: &[IndexPart]) {
        let mut seen = 0;
        for group in parts.chunk_by(|a, b| a.0 == b.0) {
            seen += group.len();
            let (name, _, _, _, _, _, keys) = &group[0];
            if seen > 200
                || !Plan::publishable(name)
                || !(1..=group.len() as i64).contains(keys)
                || group.iter().enumerate().any(|(i, r)| {
                    r.5 != group.len() as i64 || r.4 != 1 + i as i64 || !contains(visible, &r.3)
                })
            {
                self.indexes_incomplete = true;
                continue;
            }
            self.indexes.push(Index::new(group));
        }
    }
}

use super::Search;
impl Search {
    pub fn positions(&self, names: &[String]) -> Option<Vec<usize>> {
        self.order.iter().map(|(f, _)| names.iter().position(|n| *n == f.name)).collect()
    }
    pub fn next(&self, names: &[String], last: Option<&Vec<Option<String>>>) -> Option<Vec<Option<String>>> {
        let row = last?;
        let mut values = Vec::new();
        for (idx, (field, _)) in self.positions(names)?.into_iter().zip(&self.order) {
            let text = row.get(idx)?.as_deref().map(|v| field.kind.checked(v)).transpose().ok()?;
            values.push(text);
        }
        Some(values)
    }
}

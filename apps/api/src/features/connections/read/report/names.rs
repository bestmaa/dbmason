use super::Report;

impl Report {
    pub fn names(&self) -> Vec<String> {
        self.fields.iter().map(|field| field.label()).collect()
    }

    pub fn aggregated(&self) -> bool {
        self.fields.iter().any(|field| field.kind.aggregated())
    }
}

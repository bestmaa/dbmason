use super::{Column, Error, Field, Plan, Result, Search};
impl Search {
    pub fn resolve(p: &Plan, columns: &[Column], keys: &[String]) -> Result<Option<Self>> {
        let Some(c) = &p.criteria else { return Ok(None) };
        let fields = columns.iter().map(|v| Field::new(p, v)).collect::<Vec<_>>();
        let (order, stable) = Self::sort(&fields, &c.sort, keys)?;
        let mut filters = Vec::new();
        for spec in &c.filters {
            spec.append(&fields, &mut filters)?;
        }
        let mut result = Self { fields, filters, order, stable, steps: vec![] };
        if !c.after.is_empty() {
            if p.offset == 0 || !stable {
                return Err(Error::Invalid);
            }
            result.steps = result.seek(&c.after)?;
        }
        Ok(Some(result))
    }
    pub fn names(&self, ids: &[String]) -> Result<Vec<String>> {
        ids.iter().map(|i| Ok(Field::find(&self.fields, i)?.name.clone())).collect()
    }
}

use super::{Error, Record, Result, object_name};
impl Record {
    pub fn validate(&self, pg: bool) -> Result<()> {
        let n = self.columns.len();
        if !(1..=32).contains(&n)
            || self.values.len() != n
            || self.clipped.len() > n
            || !matches!(self.relation.len(), 0 | 32)
            || !self.relation.bytes().all(|b| b.is_ascii_hexdigit())
            || self
                .columns
                .iter()
                .enumerate()
                .any(|(i, c)| !object_name(c, pg) || self.columns[..i].contains(c))
            || self.values.iter().flatten().any(|v| v.chars().count() > 1024)
            || self
                .clipped
                .iter()
                .any(|&i| i >= n || self.values[i].as_ref().is_none_or(|v| v.chars().count() != 1024))
            || self.clipped.windows(2).any(|w| w[0] >= w[1])
        {
            return Err(Error::Invalid);
        }
        Ok(())
    }
}

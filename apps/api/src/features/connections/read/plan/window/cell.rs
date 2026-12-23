use super::request::{Cell, Error, Plan, Result, Window, object_name};
impl Plan {
    pub(crate) fn cell(r: &Cell, pg: bool) -> Result<Self> {
        let mut p = Self::new(r.schema.clone(), r.table.clone());
        if !object_name(&r.column, pg)
            || !object_name(&r.key, pg)
            || r.start > 98304
            || !r.start.is_multiple_of(32768)
        {
            return Err(Error::Invalid);
        }
        let id = r.value.parse::<i64>().map_err(|_| Error::Invalid)?;
        if id.to_string() != r.value {
            return Err(Error::Invalid);
        }
        p.window = Window::Cell { start: r.start };
        p.columns.push(r.column.clone());
        p.filter = Some((r.key.clone(), id));
        p.limit = 1;
        Ok(p)
    }
}

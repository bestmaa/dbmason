pub(super) use super::{
    super::{
        super::input::window::{Cell, Page},
        Error, Plan, Result, object_name,
    },
    Window,
};
impl Plan {
    pub(crate) fn page(r: &Page, pg: bool) -> Result<Self> {
        let mut p = Self::new(r.schema.clone(), r.table.clone());
        if r.columns.len() > 32
            || r.columns.iter().enumerate().any(|(i, n)| !object_name(n, pg) || r.columns[..i].contains(n))
        {
            return Err(Error::Invalid);
        }
        p.window = Window::Page { describe: r.describe };
        p.columns.clone_from(&r.columns);
        p.limit = r.limit;
        p.offset = r.offset;
        Ok(p)
    }
}

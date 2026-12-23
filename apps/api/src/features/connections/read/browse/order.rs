mod primary;
use super::{
    Error, Field, Kind, Result, Search,
    input::{Direction, Sort},
};
impl Search {
    pub(super) fn sort(
        fields: &[Field],
        sort: &[Sort],
        keys: &[String],
    ) -> Result<(Vec<(Field, bool)>, bool)> {
        let mut order: Vec<(Field, bool)> = vec![];
        for item in sort {
            let f = Field::find(fields, &item.field)?;
            if f.kind == Kind::Other || order.iter().any(|(by, _)| by.id == f.id) {
                return Err(Error::Invalid);
            }
            order.push((f.clone(), matches!(item.direction, Direction::Desc)));
        }
        let stable = primary::append(fields, keys, &mut order);
        Ok((order, stable))
    }
}

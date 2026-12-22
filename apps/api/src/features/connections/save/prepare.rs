use super::super::{
    Connection, Error, Reference, Result, Secret,
    model::Edit,
    storage::{self, Record},
};

pub fn build(db: &Connection, edit: Edit) -> Result<(Option<Reference>, Record, Secret)> {
    let Edit { previous, profile, replacement } = edit;
    let (id, password) = if let Some(reference) = &previous {
        let original = storage::load(db, reference)?;
        if original.profile.engine != profile.engine {
            return Err(Error::Invalid);
        }
        let saved = original.open()?;
        let value = match replacement {
            Some(value) => value,
            None if saved.target == profile.target => saved.password,
            None => return Err(Error::Invalid),
        };
        (original.id, value)
    } else {
        (super::identifier::generate()?, replacement.ok_or(Error::Invalid)?)
    };
    let secret = Secret { target: profile.target.clone(), password };
    let row = Record { id, profile, envelope: String::new() };
    Ok((previous, row, secret))
}

mod csv;
mod fixture;
mod json;
mod limits;
mod scope;
mod types;
mod wire;

fn push(out: &mut super::Output, values: &[Option<&str>]) {
    assert!(out.push(values.iter().map(|value| value.map(str::to_owned)).collect()).is_ok());
}

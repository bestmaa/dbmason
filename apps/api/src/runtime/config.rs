use std::{
    env,
    io::{Error, Result},
};
mod check;
pub const LOCAL: &str = "127.0.0.1:39150";
pub fn origin(release: bool) -> Result<String> {
    if !release {
        return Ok(format!("http://{LOCAL}"));
    }
    let value = env::var("DBMASON_PUBLIC_URL").map_err(|_| Error::other("Missing public URL"))?;
    if !check::valid(&value) {
        return Err(Error::other("Invalid public origin"));
    }
    Ok(value)
}

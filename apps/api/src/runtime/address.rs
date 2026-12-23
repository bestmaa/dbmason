use super::config::LOCAL;
use std::{
    env,
    io::{Error, Result},
};
pub fn address(release: bool) -> Result<&'static str> {
    if !release {
        return Ok(LOCAL);
    }
    if env::var_os("DBMASON_CONTROL_STORE").is_none()
        || env::var("DATABASE_HOST_ALLOWLIST").unwrap_or_default().trim().is_empty()
        || !std::path::Path::new("apps/web/dist/index.html").is_file()
    {
        return Err(Error::other("Missing runtime configuration or web bundle"));
    }
    match env::var("DBMASON_BIND").as_deref() {
        Ok("0.0.0.0") => Ok("0.0.0.0:39150"),
        Ok("127.0.0.1") | Err(env::VarError::NotPresent) => Ok(LOCAL),
        _ => Err(Error::other("Invalid bind address")),
    }
}

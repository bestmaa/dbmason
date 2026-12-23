mod build;
use std::{
    env, fs,
    io::{Error, Result},
    os::unix::fs::OpenOptionsExt,
    path::PathBuf,
};
pub fn initialize() -> Result<()> {
    let path =
        PathBuf::from(env::var_os("DBMASON_CONTROL_STORE").ok_or(Error::other("Missing control path"))?);
    let temporary = path.with_extension("sqlite.new");
    if path.try_exists()? || path == temporary {
        return Err(Error::other("Refusing existing store"));
    }
    let file = fs::OpenOptions::new().write(true).create_new(true).mode(0o600).open(&temporary)?;
    let result = build::create(&temporary).and_then(|_| {
        file.sync_all()?;
        fs::hard_link(&temporary, &path)
    });
    fs::remove_file(temporary)?;
    result
}

pub const SCHEMA: &str = concat!(
    include_str!("../../../../control/v1.sql"),
    include_str!("../../../../control/v2.sql"),
    include_str!("../../../../control/v3.sql"),
);

use std::io::{Error, Result};
pub struct Target {
    pub database: String,
    pub user: String,
    pub password: String,
    pub port: u16,
}

impl Target {
    pub fn load(engine: &str) -> Result<Self> {
        let get = |key| {
            std::env::var(format!("DBMASON_{engine}_{key}"))
                .map_err(|_| Error::other("Missing catalog configuration"))
        };
        let database = get("DATABASE")?;
        let user = get("USER")?;
        let port = get("PORT")?.parse().map_err(|_| Error::other("Invalid port"))?;
        let password = get("PASSWORD")?;
        if !database.starts_with("dbmason_test_")
            || !user.starts_with("reader_")
            || password.is_empty()
            || port < 1024
        {
            return Err(Error::other("Expected a disposable catalog and reader login"));
        }
        Ok(Self { database, user, password, port })
    }
}

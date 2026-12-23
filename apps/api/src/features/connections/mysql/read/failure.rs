use super::Error;
pub fn map(error: sqlx::Error) -> Error {
    match error
        .as_database_error()
        .and_then(|e| e.try_downcast_ref::<sqlx::mysql::MySqlDatabaseError>())
        .map(|e| e.number())
    {
        Some(1205 | 3024) => Error::Timeout,
        Some(1142 | 1146) => Error::Forbidden,
        _ => Error::Remote,
    }
}

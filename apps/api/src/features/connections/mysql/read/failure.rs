use super::Error;
pub fn map(error: sqlx::Error) -> Error {
    match error
        .as_database_error()
        .and_then(|e| e.try_downcast_ref::<sqlx::mysql::MySqlDatabaseError>())
        .map(|e| e.number())
    {
        Some(1205 | 3024) => Error::Timeout,
        Some(1142 | 1143 | 1146 | 1356) => Error::Forbidden,
        _ => Error::Remote,
    }
}

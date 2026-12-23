use super::Error;
pub fn map(error: sqlx::Error) -> Error {
    match error.as_database_error().and_then(|e| e.code()).as_deref() {
        Some("42501" | "42P01" | "3F000") => Error::Forbidden,
        Some("57014" | "55P03") => Error::Timeout,
        _ => Error::Remote,
    }
}

use sqlx::mysql::MySqlDatabaseError;
pub fn classify(error: &sqlx::Error) -> &'static str {
    match error
        .as_database_error()
        .and_then(|e| e.try_downcast_ref::<MySqlDatabaseError>())
        .map(|e| e.number())
    {
        Some(1045 | 3118) => "login",
        Some(1130) => "host",
        Some(1044) => "denied",
        Some(1049) => "missing",
        _ => "unavailable",
    }
}

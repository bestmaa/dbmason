pub fn code(status: u16) -> &'static str {
    match status {
        400 => "INVALID_INPUT",
        401 => "UNAUTHENTICATED",
        403 => "FORBIDDEN",
        404 => "UNSUPPORTED_ENGINE",
        405 => "UNSUPPORTED_OPERATION",
        409 => "STALE_CONNECTION",
        413 => "REQUEST_TOO_LARGE",
        422 => "UNSUPPORTED_OPERATION",
        429 => "BUSY",
        502 => "DATABASE_UNAVAILABLE",
        503 => "DATABASE_UNAVAILABLE",
        504 => "DATABASE_TIMEOUT",
        _ => "DATABASE_UNAVAILABLE",
    }
}

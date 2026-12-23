pub enum Error {
    Invalid,
    Incomplete(String),
    Denied,
    Forbidden,
    Conflict,
    Store,
    Busy,
    Attempt,
    Remote,
    Timeout,
}
impl From<rusqlite::Error> for Error {
    fn from(_: rusqlite::Error) -> Self {
        Self::Store
    }
}

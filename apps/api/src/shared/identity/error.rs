pub enum Error {
    Invalid,
    Denied,
    Forbidden,
    Conflict,
    Store,
    Busy,
    Attempt,
}
impl From<rusqlite::Error> for Error {
    fn from(_: rusqlite::Error) -> Self {
        Self::Store
    }
}

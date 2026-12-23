use super::{Error, Reason};
impl Reason {
    pub fn from_result<T>(result: &super::super::Result<T>) -> Self {
        match result {
            Ok(_) => Self::Completed,
            Err(Error::Denied | Error::Attempt | Error::Forbidden) => Self::Denied,
            Err(Error::Conflict) => Self::Stale,
            Err(Error::Busy) => Self::Busy,
            Err(Error::Store | Error::Incomplete(_)) => Self::Storage,
            Err(Error::Invalid) => Self::Invalid,
            Err(Error::Remote) => Self::Remote,
            Err(Error::Timeout) => Self::Timeout,
            Err(Error::Cancelled) => Self::Cancelled,
        }
    }
    pub fn outcome(self) -> &'static str {
        match self {
            Self::Requested => "requested",
            Self::Completed | Self::Preview | Self::Verified => "succeeded",
            _ => "failed",
        }
    }
}

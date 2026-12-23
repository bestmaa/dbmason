mod export;
mod frames;
mod send;
use super::{Error, Stop, StreamJob};

impl StreamJob {
    pub async fn cancelled(&self) {
        tokio::select! {
            _ = self.signal.cancelled() => (),
            _ = self.sender.closed() => (),
        }
    }

    pub(super) fn reason(&self) -> Option<Error> {
        match self.signal.reason() {
            Some(Stop::Timeout) => Some(Error::Timeout),
            Some(Stop::Cancelled) => Some(Error::Cancelled),
            None if self.sender.is_closed() => Some(Error::Cancelled),
            None => None,
        }
    }
}

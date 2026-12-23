mod persist;
mod snapshot;
use super::Location;
pub use persist::record;
pub use snapshot::capture;

pub struct Capture {
    owner: i64,
    epoch: i64,
    location: Location,
    engine: String,
}

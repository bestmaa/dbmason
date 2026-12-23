mod classify;
use super::Error;
#[derive(Clone, Copy, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Reason {
    Requested,
    Completed,
    Preview,
    Verified,
    Blocked,
    Denied,
    Stale,
    Invalid,
    Busy,
    Storage,
    Remote,
    Timeout,
    Cancelled,
    Partial,
    Uncertain,
    Missing,
}

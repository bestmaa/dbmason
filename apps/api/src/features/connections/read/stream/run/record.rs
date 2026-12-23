use super::super::{Result, StreamJob, Value};
use crate::shared::identity::{Event, Reason};

pub async fn finish(job: &StreamJob, mut event: Event, result: Result<Value>) -> Result<Value> {
    let result = if job.export {
        result.and_then(|data| {
            event.exported(&data)?;
            Ok(data)
        })
    } else {
        result
    };
    event.finish(&job.store, Reason::from_result(&result)).await.and(result)
}

use super::super::super::{Result, Stop, StreamJob, Value};
use tokio::time::{Duration, sleep};

pub async fn run(job: &StreamJob, work: impl Future<Output = Result<Value>>) -> Result<Value> {
    tokio::pin!(work);
    tokio::select! {
        biased;
        _ = sleep(Duration::from_secs(7)) => {
            job.signal.stop(Stop::Timeout);
            work.await
        }
        result = &mut work => result,
    }
}

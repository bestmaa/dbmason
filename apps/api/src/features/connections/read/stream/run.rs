mod terminal;
mod work;
use super::{App, Registration, Request, StreamJob, history};
use crate::shared::identity::{Event, Reason};

pub(super) async fn execute(
    app: App,
    engine: String,
    request: Request,
    mut job: StreamJob,
    registration: Registration,
    event: Event,
) {
    let result = work::run(&app, &engine, &request, &job, &registration.id).await;
    let result = event.finish(&job.store, Reason::from_result(&result)).await.and(result);
    let completed = result.is_ok() && job.reason().is_none();
    let warning = history::record(&job.store, &job.token, job.history.take(), completed).await;
    // Once the read finishes, remove the job before emitting the terminal frame.
    drop(registration);
    job.terminal(terminal::message(result, warning)).await;
}

mod terminal;
mod work;
use super::{App, Registration, Request, StreamJob};
use crate::shared::identity::{Event, Reason};

pub(super) async fn execute(
    app: App,
    engine: String,
    request: Request,
    job: StreamJob,
    registration: Registration,
    event: Event,
) {
    let result = work::run(&app, &engine, &request, &job, &registration.id).await;
    let result = event.finish(&job.store, Reason::from_result(&result)).await.and(result);
    // Once the read finishes, remove the job before emitting the terminal frame.
    drop(registration);
    job.terminal(terminal::message(result)).await;
}

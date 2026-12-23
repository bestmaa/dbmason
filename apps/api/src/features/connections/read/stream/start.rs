mod prepare;
use super::{App, Error, Request, Result, StreamJob, history, mpsc, run};

pub async fn start(
    app: App,
    token: String,
    engine: String,
    request: Request,
) -> Result<mpsc::Receiver<Vec<u8>>> {
    let store = app.store.as_ref().ok_or(Error::Denied)?.clone();
    prepare::query(&request, &engine)?;
    let actor = prepare::actor(&store, &token, &request).await?;
    let capture = history::capture(&store, &token, &engine, &request).await;
    let registration = app.jobs.register(actor, &token, &engine)?;
    let event = prepare::audit(&store, &token, &engine, &request).await?;
    let (sender, receiver) = mpsc::channel(1);
    let job = StreamJob {
        signal: registration.signal.clone(),
        sender,
        store,
        token,
        reference: request.connection.clone(),
        history: capture,
    };
    tokio::spawn(run::execute(app, engine, request, job, registration, event));
    Ok(receiver)
}

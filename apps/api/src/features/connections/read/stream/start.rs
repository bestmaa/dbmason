mod prepare;
use super::{App, Error, Operation, Request, Result, StreamJob, mpsc, run};

pub async fn start(
    app: App,
    token: String,
    engine: String,
    request: Request,
) -> Result<mpsc::Receiver<Vec<u8>>> {
    let store = app.store.as_ref().ok_or(Error::Denied)?.clone();
    prepare::query(&request, &engine)?;
    let (registration, event, capture) = prepare::admit(&app, &store, &token, &engine, &request).await?;
    let (sender, receiver) = mpsc::channel(1);
    let job = StreamJob {
        signal: registration.signal.clone(),
        sender,
        store,
        token,
        reference: request.connection.clone(),
        activity: capture,
        export: matches!(&request.operation, Operation::Export(_)),
    };
    tokio::spawn(run::execute(app, engine, request, job, registration, event));
    Ok(receiver)
}

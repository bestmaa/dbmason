use super::{App, Arc, Mutex, Session, Target, identity};
impl App {
    pub fn load(preflight: identity::Preflight, release: bool) -> std::io::Result<Self> {
        let (store, session) = match std::env::var_os("DBMASON_CONTROL_STORE") {
            Some(path) => {
                if std::env::var_os("DBMASON_LAUNCH_KEY").is_some() {
                    return Err(std::io::Error::other("Select one authentication mode"));
                }
                let store = identity::Store::open(path, preflight)
                    .map_err(|_| std::io::Error::other("Invalid control store or account configuration"))?;
                (Some(Arc::new(store)), None)
            }
            None => (None, Some(Arc::new(Mutex::new(Session::start()?)))),
        };
        Ok(Self {
            session,
            store,
            pilot: if release { None } else { Some(Arc::new((Target::load("PG")?, Target::load("MYSQL")?))) },
            inventory: Arc::new(tokio::sync::Semaphore::new(2)),
            reads: Arc::new(super::budget::Budget::new()),
            jobs: Arc::new(super::jobs::Jobs::default()),
            probes: Arc::new(tokio::sync::Semaphore::new(2)),
            slots: Arc::new(tokio::sync::Semaphore::new(2)),
        })
    }
}

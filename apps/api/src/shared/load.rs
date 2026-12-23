use super::{App, Arc, Mutex, Session, Target, identity};
impl App {
    pub fn load(preflight: identity::Preflight) -> std::io::Result<Self> {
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
            postgres: Arc::new(Target::load("PG")?),
            mysql: Arc::new(Target::load("MYSQL")?),
            inventory: Arc::new(tokio::sync::Semaphore::new(2)),
            reads: Arc::new(super::budget::Budget::new()),
            slots: Arc::new(tokio::sync::Semaphore::new(2)),
        })
    }
}

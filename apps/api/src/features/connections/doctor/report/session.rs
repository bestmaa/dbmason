use super::{Report, Status::*};
impl Report {
    pub fn connected(&mut self, verified: bool) {
        if verified {
            self.certificate = Passed;
        }
        self.login = Passed;
        self.database = Passed;
        self.identity = Unknown;
    }
    pub fn matched(&mut self, ok: bool) -> bool {
        self.identity = ok.into();
        if ok {
            self.metadata = Unknown;
        } else {
            self.issue = "identity";
        }
        ok
    }
}

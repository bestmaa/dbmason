use super::{Report, Status::*};
impl Report {
    pub fn rejected(&mut self, verified: bool, issue: &'static str) {
        self.issue = issue;
        if issue == "tls" {
            self.certificate = Failed;
            return;
        }
        if issue == "unavailable" {
            return;
        }
        if issue == "host" {
            self.login = Failed;
            return;
        }
        if verified {
            self.certificate = Passed;
        }
        if issue == "login" {
            self.login = Failed;
        } else {
            self.login = Passed;
            self.database = Failed;
        }
    }
}

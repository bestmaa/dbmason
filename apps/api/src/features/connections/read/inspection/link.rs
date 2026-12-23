mod build;
mod candidates;
mod identity;
use super::{Column, Plan, Report, contains};
pub type Pair = (String, String, String, String, String, i64, i64);
#[derive(serde::Serialize)]
pub struct Link {
    pub id: String,
    pub name: String,
    pub schema: String,
    pub table: String,
    pub source: Vec<String>,
    pub target: Vec<String>,
}
impl Report {
    pub fn allow(&mut self, link: Link, columns: &[Column]) {
        if link.target.iter().all(|name| contains(columns, name)) {
            self.links.push(link);
        } else {
            self.links_incomplete = true;
        }
    }
}

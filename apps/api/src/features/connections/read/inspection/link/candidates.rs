use super::{Column, Link, Pair, Plan, Report};
impl Report {
    pub fn candidates(&mut self, p: &Plan, visible: &[Column], pairs: &[Pair]) -> Vec<Link> {
        let mut links = Vec::new();
        let mut seen = 0;
        for group in pairs.chunk_by(|a, b| a.0 == b.0) {
            seen += group.len();
            if seen > 200 || links.len() >= 32 {
                self.links_incomplete = true;
                break;
            }
            if let Some(link) = Link::build(p, visible, group) {
                links.push(link)
            } else {
                self.links_incomplete = true;
            }
        }
        links
    }
}

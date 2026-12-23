use super::{Error, ReportColumn, Result, browse::Kind};

#[derive(Clone, Copy, PartialEq, Eq, serde::Deserialize, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ReportJoinKind {
    Inner,
    Left,
}

#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ReportJoin {
    pub kind: ReportJoinKind,
    pub left: ReportColumn,
    pub right: ReportColumn,
}

impl ReportJoin {
    pub(super) fn validate(&self, pg: bool, count: usize, next: usize) -> Result<()> {
        if self.right.source != next || self.left.source >= next {
            return Err(Error::Invalid);
        }
        self.left.validate(pg, count)?;
        self.right.validate(pg, count)
    }
    pub(super) fn check(left: Kind, right: Kind) -> Result<()> {
        (left == right && left != Kind::Other).then_some(()).ok_or(Error::Invalid)
    }
}

mod kind;
use super::{ReportColumn, Result, browse::Kind};
pub use kind::ReportFieldKind;

#[derive(PartialEq, Eq, serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ReportField {
    pub kind: ReportFieldKind,
    pub field: ReportColumn,
}

impl ReportField {
    pub(super) fn check(&self, kind: Kind) -> Result<()> {
        self.kind.check(kind)
    }

    pub(super) fn label(&self) -> String {
        let reference = self.field.label();
        match self.kind {
            ReportFieldKind::Value => reference,
            ReportFieldKind::Day => format!("day({reference})"),
            ReportFieldKind::Count => format!("count({reference})"),
            ReportFieldKind::Sum => format!("sum({reference})"),
        }
    }
}

use super::super::{Error, Result, browse::Kind};

#[derive(Clone, Copy, PartialEq, Eq, serde::Deserialize, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ReportFieldKind {
    Value,
    Day,
    Count,
    Sum,
}

impl ReportFieldKind {
    pub fn aggregated(self) -> bool {
        matches!(self, Self::Count | Self::Sum)
    }

    pub(super) fn check(self, kind: Kind) -> Result<()> {
        let valid = match self {
            Self::Value | Self::Count => true,
            Self::Day => matches!(kind, Kind::Date | Kind::Instant),
            Self::Sum => kind == Kind::Number,
        };
        valid.then_some(()).ok_or(Error::Invalid)
    }
}

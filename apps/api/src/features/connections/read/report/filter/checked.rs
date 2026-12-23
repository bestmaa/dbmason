use super::super::{Error, Result, browse::Kind};
use super::{ReportFilter, ReportFilterOp as Op};

impl ReportFilter {
    pub fn validate(&self) -> Result<()> {
        let valid = match (self.op, self.value.as_deref()) {
            (Op::IsNull | Op::NotNull, None) => true,
            (Op::IsNull | Op::NotNull, Some(_)) | (_, None) => false,
            (_, Some(value)) => value.len() <= 256 && !value.contains('\0'),
        };
        valid.then_some(()).ok_or(Error::Invalid)
    }

    pub fn checked(&self, kind: Kind) -> Result<Option<String>> {
        self.validate()?;
        match (self.op, self.value.as_deref()) {
            (Op::IsNull | Op::NotNull, None) => Ok(None),
            (Op::Eq | Op::Ne, Some(value)) => kind.checked(value).map(Some),
            (Op::Lt | Op::Lte | Op::Gt | Op::Gte, Some(value)) if kind != Kind::Text => {
                kind.checked(value).map(Some)
            }
            _ => Err(Error::Invalid),
        }
    }
}

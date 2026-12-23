#[derive(Clone, Copy, PartialEq, Default, serde::Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Status {
    #[default]
    Skipped,
    Passed,
    Failed,
    Unknown,
}
impl From<bool> for Status {
    fn from(yes: bool) -> Self {
        if yes { Self::Passed } else { Self::Failed }
    }
}
impl Status {
    pub fn all(checks: &[Self]) -> Self {
        if checks.contains(&Self::Failed) {
            Self::Failed
        } else if checks.iter().all(|s| *s == Self::Passed) {
            Self::Passed
        } else {
            Self::Unknown
        }
    }
}

use super::Operation;
impl Operation {
    pub fn metadata(&self) -> bool {
        matches!(
            self,
            Self::Confirm(_)
                | Self::Structure { .. }
                | Self::Relationships { .. }
                | Self::Inspect { .. }
                | Self::Related { .. }
        )
    }
}

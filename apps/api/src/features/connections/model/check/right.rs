use super::Operation;
impl Operation {
    pub fn table_right(self) -> Option<&'static str> {
        match self {
            Self::Select => Some("SELECT"),
            Self::Insert | Self::InsertWithSequence => Some("INSERT"),
            Self::Update => Some("UPDATE"),
            Self::Delete => Some("DELETE"),
            Self::CreateTable => Some("CREATE"),
            _ => None,
        }
    }
}

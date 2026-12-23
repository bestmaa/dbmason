use super::{Error, Result, identifier};
use std::{iter::Peekable, str::SplitAsciiWhitespace};
pub struct Tokens<'a>(pub Peekable<SplitAsciiWhitespace<'a>>);
impl Tokens<'_> {
    pub fn take(&mut self, keyword: &str) -> bool {
        self.0.next_if(|word| word.eq_ignore_ascii_case(keyword)).is_some()
    }
    pub fn expect(&mut self, word: &str) -> Result<()> {
        self.take(word).then_some(()).ok_or(Error::Invalid)
    }
    pub fn name(&mut self) -> Result<String> {
        let word = self.0.next().ok_or(Error::Invalid)?;
        if !identifier(word) || word.contains('-') {
            return Err(Error::Invalid);
        }
        Ok(word.to_owned())
    }
    pub fn number<T: std::str::FromStr>(&mut self) -> Result<T> {
        self.0.next().ok_or(Error::Invalid)?.parse().map_err(|_| Error::Invalid)
    }
}

use super::Plan;
impl Plan {
    // This is a second exclusion on top of explicit engine column grants.
    pub fn publishable(name: &str) -> bool {
        let key: String =
            name.chars().filter(char::is_ascii_alphanumeric).map(|c| c.to_ascii_lowercase()).collect();
        ![
            "password",
            "passwd",
            "passphrase",
            "token",
            "secret",
            "private",
            "apikey",
            "accesskey",
            "credential",
            "recoverycode",
            "sessionid",
            "salt",
            "hash",
            "totp",
            "authkey",
        ]
        .iter()
        .any(|marker| key.contains(marker))
    }
}

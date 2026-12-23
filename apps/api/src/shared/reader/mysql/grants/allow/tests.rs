use super::direct;
#[test]
fn only_explicit_data_grants_match_the_authenticated_account() {
    let check = |grant: &str| direct(grant, "report", "%");
    assert!(check("GRANT SELECT, UPDATE ON `shop`.`items` TO `report`@`%`"));
    for grant in [
        "GRANT SELECT ON *.* TO `report`@`%`",
        "GRANT EXECUTE ON `shop`.* TO `report`@`%`",
        "GRANT SELECT ON `shop`.* TO `report`@`%` WITH GRANT OPTION",
        "GRANT SELECT ON `shop`.* TO `report`@`local`",
        "GRANT `role`@`%` TO `report`@`%`",
    ] {
        assert!(!check(grant));
    }
}

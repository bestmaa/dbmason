pub const STANDARD: &str = "SELECT u.User FROM mysql.user u
 WHERE @@GLOBAL.mandatory_roles='' AND u.account_locked='N' AND u.password_expired='N'
 AND u.User NOT IN ('','root') AND u.User NOT LIKE 'mysql.%'
 AND CONCAT(u.User,'@',u.Host)<>CURRENT_USER()
 AND NOT EXISTS (SELECT 1 FROM mysql.user v WHERE v.User=u.User AND v.Host<>u.Host)
 AND NOT EXISTS (SELECT 1 FROM mysql.role_edges r WHERE r.TO_USER=u.User AND r.TO_HOST=u.Host)
 AND NOT EXISTS (SELECT 1 FROM mysql.proxies_priv p WHERE p.User=u.User AND p.Host=u.Host)
 AND NOT EXISTS (SELECT 1 FROM mysql.global_grants g WHERE g.User=u.User AND g.Host=u.Host)
 AND NOT EXISTS (SELECT 1 FROM information_schema.USER_PRIVILEGES p
     WHERE p.GRANTEE=CONCAT(QUOTE(u.User),'@',QUOTE(u.Host)) AND p.PRIVILEGE_TYPE<>'USAGE')
 AND NOT EXISTS (SELECT 1 FROM mysql.db d WHERE d.User=u.User AND d.Host=u.Host AND d.Grant_priv='Y')
 AND NOT EXISTS (SELECT 1 FROM mysql.tables_priv t WHERE t.User=u.User AND t.Host=u.Host
     AND FIND_IN_SET('Grant',t.Table_priv))
 AND NOT EXISTS (SELECT 1 FROM mysql.procs_priv p WHERE p.User=u.User AND p.Host=u.Host
     AND FIND_IN_SET('Grant',p.Proc_priv))
 ORDER BY u.User LIMIT 200";

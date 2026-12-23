pub const PAGE: &str = "WITH recent AS (
 SELECT e.*, datetime(e.created_at) at_utc,
 e.outcome='requested' AND NOT EXISTS (
 SELECT 1 FROM audit_events t WHERE t.request_id=e.request_id
 AND t.action=e.action AND t.id>e.id AND t.outcome IN ('succeeded','failed')
 ) AS missing
 FROM audit_events e WHERE e.id < ?1
 )
 SELECT * FROM recent WHERE ?2=0 OR missing ORDER BY id DESC LIMIT 51";

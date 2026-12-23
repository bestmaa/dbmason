export function seed({ user, database }, sql, rows) {
  const account = `'${user}'@'%'`
  sql(`USE ${database}; SET time_zone='+05:30';
    CREATE TABLE activity(team integer, seq integer, exercise varchar(40), started_at timestamp(6),
    training_date date, score decimal(16,4), notes text, temporary_flag text, PRIMARY KEY(team,seq));
    INSERT INTO activity VALUES ${rows};
    GRANT SELECT(team,seq,exercise,started_at,training_date,score,temporary_flag) ON activity TO ${account};
    CREATE SQL SECURITY INVOKER VIEW activity_view AS SELECT team,seq,score FROM activity;
    GRANT SELECT(team,seq,score),SHOW VIEW ON activity_view TO ${account};`)
  return () => sql(`REVOKE SELECT(temporary_flag) ON ${database}.activity FROM ${account}`)
}

def probe(socket, database, password):
    args = ['mysql', '--no-defaults', '--no-login-paths', '--protocol=socket',
            '--socket=' + socket, '--user=dbmason_observer', '--database=' + database,
            '--connect-timeout=2', '--batch', '--raw', '--skip-column-names', '--skip-reconnect']
    query = """SET SESSION lock_wait_timeout=1;
               START TRANSACTION READ ONLY;
               SELECT /*+ MAX_EXECUTION_TIME(1500) */
                 connected,capacity,active,slow,blocked,bytes,counter,started,reset_marker
               FROM dbmason_metrics_v1
               WHERE CURRENT_USER()='dbmason_observer@localhost' LIMIT 2;
               ROLLBACK;"""
    return args, {'MYSQL_PWD': password}, query, '\t'

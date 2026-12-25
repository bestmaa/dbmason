def probe(socket, database, password):
    args = ['psql', '-X', '-w', '-qAt', '-v', 'ON_ERROR_STOP=1', '-h', socket,
            '-U', 'dbmason_observer', '-d', database]
    env = {'PGPASSWORD': password, 'PGCONNECT_TIMEOUT': '2',
           'PGOPTIONS': '-c default_transaction_read_only=on -c statement_timeout=1500 '
                        '-c lock_timeout=500 -c search_path=pg_catalog'}
    query = """SELECT connected,capacity,active,slow,blocked,bytes,counter,started,reset
               FROM public.dbmason_metrics_v1()
               WHERE current_user='dbmason_observer' LIMIT 2"""
    return args, env, query, '|'

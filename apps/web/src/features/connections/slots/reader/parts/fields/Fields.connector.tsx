import { useLocale } from '../../../../../../shared/capabilities/locale/useLocale'
import type { useReader, Mode } from '../../hooks/useReader'
import { FieldsUI } from './Fields.ui'
import './fields.css'
type State = ReturnType<typeof useReader>
export function ModeSelector({ state }: { state: State }) {
  const { t } = useLocale()
  return (
    <label>
      {t('Read mode')}
      <select
        name="mode"
        value={state.mode}
        onChange={(event) => state.setMode(event.target.value as Mode)}
      >
        <option value="catalog">{t('Visible tables')}</option>
        <option value="explore">{t('Explore objects')}</option>
        <option value="rows">{t('Browse rows')}</option>
        <option value="query">{t('SQL query')}</option>
        <option value="report">{t('Report builder')}</option>
      </select>
    </label>
  )
}
export function FieldsConnector({ state, mysql }: { state: State; mysql: boolean }) {
  const { t } = useLocale()
  return (
    <FieldsUI
      fieldsSlot={
        <>
          <div className="read-pair">
            <label>
              {state.mode === 'explore' ? t('Starting database') : t('Database')}
              <input
                name="database"
                required
                autoComplete="off"
                defaultValue={state.target.database}
              />
            </label>
            <label>
              {t('Database login')}
              <input name="user" required autoComplete="off" defaultValue={state.target.user} />
            </label>
            {mysql && (
              <label>
                {t('Account host')}
                <input
                  required
                  name="host"
                  placeholder="localhost"
                  defaultValue={state.target.host}
                />
              </label>
            )}
          </div>
          {state.mode !== 'structure' && state.mode !== 'relationships' && (
            <ModeSelector state={state} />
          )}
          {(state.mode === 'structure' ||
            state.mode === 'relationships' ||
            state.mode === 'rows') && (
            <div className="read-pair">
              {!mysql && (
                <label>
                  {t('Schema')}
                  <input name="schema" required defaultValue="public" />
                </label>
              )}
              <label>
                {t('Table')}
                <input name="table" required />
              </label>
              {state.mode === 'rows' && (
                <>
                  <label>
                    {t('Row limit')}
                    <input
                      name="limit"
                      type="number"
                      min="1"
                      max="200"
                      defaultValue="50"
                      required
                    />
                  </label>
                  <label>
                    {t('Offset')}
                    <input
                      value={state.offset}
                      onChange={(event) => state.setOffset(event.currentTarget.value)}
                      name="offset"
                      type="number"
                      min="0"
                      max="100000"
                      required
                    />
                  </label>
                </>
              )}
            </div>
          )}
          <label>
            {t('Temporary password')}
            <input type="password" name="password" required autoComplete="off" />
          </label>
        </>
      }
    />
  )
}

// @vitest-environment jsdom

import { render } from '@testing-library/react'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

import { TwoFactorBootstrapConnector } from '@/features/two-factor-auth/connectors/TwoFactorBootstrapConnector'

vi.mock('@/features/two-factor-auth/services/twoFactorAuthClient', () => ({
  twoFactorAuthClient: {},
}))

it('keeps the owner fields and submit button disabled until the handlers are attached', () => {
  const container = document.createElement('div')
  const form = createElement(TwoFactorBootstrapConnector, { apiRoute: '/api', loginPath: '/login' })
  container.innerHTML = renderToString(form)
  expect(container.querySelectorAll('input:disabled')).toHaveLength(4)
  expect(container.querySelector('button:disabled')).not.toBeNull()

  expect(container.querySelector('form')?.method).toBe('post')
  const view = render(form, { container, hydrate: true })
  expect(container.querySelectorAll('input:enabled')).toHaveLength(4)
  expect(container.querySelector('button:enabled')).not.toBeNull()
  view.unmount()
})

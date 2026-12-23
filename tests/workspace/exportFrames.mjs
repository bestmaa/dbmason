import assert from 'node:assert/strict'
import { streamJob } from './stream.mjs'

export async function exportResult(body, operation, first) {
  const job = first ?? (await streamJob(body))
  const chunks = []
  let bytes = 0
  let terminal
  for (let frame; (frame = await body.next()) !== null;) {
    assert.equal(terminal, undefined, 'Frame after export terminal')
    if (frame.kind === 'chunk') {
      const length = Buffer.byteLength(frame.text)
      assert.ok(length > 0 && length <= 16384)
      bytes += length
      assert.ok(bytes <= operation.maxBytes)
      chunks.push(frame.text)
    } else {
      assert.ok(frame.kind === 'complete' || frame.kind === 'error')
      terminal = frame
    }
  }
  assert.ok(terminal, 'Export ended without a terminal frame')
  if (terminal.kind === 'complete') {
    assert.equal(terminal.bytes, bytes)
    assert.ok(
      Number.isSafeInteger(terminal.rows) &&
        terminal.rows >= 0 &&
        terminal.rows <= operation.maxRows,
    )
    assert.equal(typeof terminal.truncated, 'boolean')
  }
  return { job, terminal, text: chunks.join(''), bytes }
}

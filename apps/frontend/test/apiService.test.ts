import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, beforeEach, mock, test } from 'node:test'

import { alertService } from '../src/common/services/alertService.ts'
import { ApiError, apiService } from '../src/common/services/apiService.ts'

let url = ''
let received = { method: '', type: '', body: '' }

const server = createServer((req, res) => {
  let body = ''
  req.on('data', (chunk) => (body += chunk))
  req.on('end', () => {
    received = { method: req.method ?? '', type: req.headers['content-type'] ?? '', body }
    const [, status, content = ''] = decodeURIComponent(req.url ?? '').split('/')
    if (status === 'slow') return
    res.writeHead(Number(status)).end(content)
  })
})

before(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
after(() => {
  server.closeAllConnections()
  server.close()
})
beforeEach(() => alertService.getAlerts().forEach(({ id }) => alertService.dismiss(id)))

const levels = () => alertService.getAlerts().map(({ level }) => level)
const path = (status: number, body: unknown) => `${url}/${status}/${encodeURIComponent(JSON.stringify(body))}`
const failsWith = (code: string) => (error: unknown) => error instanceof ApiError && error.code === code

test('devuelve los datos sin avisar', async () => {
  assert.deepEqual(await apiService.get(path(200, { ok: true })), { ok: true })
  assert.deepEqual(levels(), [])
})

test('manda el cuerpo en JSON, acepta respuestas vacías y avisa el éxito', async () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  assert.equal(await apiService.post(`${url}/204`, { name: 'Ana' }, { successMessage: 'Cliente guardado' }), undefined)
  assert.deepEqual(received, { method: 'POST', type: 'application/json', body: '{"name":"Ana"}' })
  assert.deepEqual(levels(), ['success'])
  mock.timers.tick(5_000)
  assert.deepEqual(levels(), [])
  mock.timers.reset()
})

test('un archivo va tal cual, con su tipo', async () => {
  await apiService.put(`${url}/204`, new Blob(['foto'], { type: 'image/jpeg' }))
  assert.deepEqual(received, { method: 'PUT', type: 'image/jpeg', body: 'foto' })
})

test('cada error de la API avisa con su nivel', async () => {
  const cases = [
    [403, 'feature_not_available', 'info'],
    [403, 'read_only', 'warning'],
    [401, 'unauthenticated', 'warning'],
    [400, 'bad_request', 'error'],
    [500, 'internal_error', 'error'],
  ] as const
  for (const [status, code, level] of cases) {
    await assert.rejects(apiService.get(path(status, { code })), failsWith(code))
    assert.equal(alertService.getAlerts().at(-1)?.level, level, code)
  }
})

test('conserva los datos del error', async () => {
  await assert.rejects(apiService.get(path(403, { code: 'limit_reached', max: 5 })), (error: ApiError) => {
    assert.equal(error.status, 403)
    assert.deepEqual(error.details, { code: 'limit_reached', max: 5 })
    return true
  })
})

test('respuestas sin code o que no son JSON', async () => {
  await assert.rejects(apiService.get(path(429, { message: 'Too many' })), failsWith('too_many_requests'))
  await assert.rejects(apiService.get(path(404, {})), failsWith('unknown'))
  await assert.rejects(apiService.get(`${url}/200/${encodeURIComponent('<html>')}`), failsWith('invalid_response'))
})

test('si se corta por tiempo, al guardar pide revisar antes de repetir', async () => {
  await assert.rejects(apiService.get(`${url}/slow`, { timeoutMs: 30 }), failsWith('timeout'))
  await assert.rejects(apiService.post(`${url}/slow`, {}, { timeoutMs: 30 }), failsWith('timeout'))
  assert.deepEqual(levels(), ['error', 'warning'])
})

test('sin conexión avisa una sola vez aunque fallen varios pedidos', async () => {
  const offline = 'http://127.0.0.1:1/'
  await Promise.all([1, 2, 3].map(() => assert.rejects(apiService.get(offline), failsWith('network'))))
  assert.deepEqual(levels(), ['error'])
})

test('no avisa si se cancela o si es silencioso', async () => {
  const controller = new AbortController()
  const pending = apiService.get(`${url}/slow`, { signal: controller.signal })
  controller.abort()
  await assert.rejects(pending, { name: 'AbortError' })
  await assert.rejects(apiService.get(path(401, { code: 'unauthenticated' }), { silent: true }), failsWith('unauthenticated'))
  assert.deepEqual(levels(), [])
})

test('con una lista en silent, la pantalla maneja esos errores y el resto se avisa', async () => {
  const silent = ['INVALID_EMAIL_OR_PASSWORD']
  await assert.rejects(apiService.post(path(401, { code: 'INVALID_EMAIL_OR_PASSWORD' }), {}, { silent }))
  assert.deepEqual(levels(), [])
  await assert.rejects(apiService.post(path(500, { code: 'internal_error' }), {}, { silent }))
  assert.deepEqual(levels(), ['error'])
})

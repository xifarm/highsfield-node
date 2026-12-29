'use strict'
const { setTimeout: pause } = require('node:timers/promises')

class HighsfieldError extends Error {
  constructor(response, body) {
    super(body?.message || 'Highsfield HTTP ' + response.status)
    this.name = 'HighsfieldError'
    this.status = response.status
    this.code = body?.code
    this.retryAfter = response.headers.get('retry-after')
  }
}

function checkText(value, name) {
  if (typeof value !== 'string' || !value.trim()) throw new TypeError('Missing ' + name)
}

class Highsfield {
  #key
  #fetch
  constructor({apiKey = process.env.HIGHSFIELD_API_KEY || process.env.MEDIA_API_KEY, fetch = globalThis.fetch} = {}) {
    checkText(apiKey, 'API key')
    this.#key = apiKey.trim()
    this.#fetch = fetch
    this.images = this.#media('images')
    this.videos = this.#media('videos')
  }

  async #request(path, body, signal) {
    const headers = { Authorization: 'Bearer ' + this.#key }
    if (typeof body === 'string') {
      if (Buffer.byteLength(body) > 32768) throw new RangeError('JSON exceeds 32 KiB')
      headers['Content-Type'] = 'application/json'
    }
    const response = await this.#fetch('https://highsfield.com/api/v1/' + path, {
      method: body === undefined ? 'GET' : 'POST', headers, body, signal, redirect: 'error'
    })
    const result = await response.json().catch(error => {
      if (!(error instanceof SyntaxError)) throw error
    })
    if (!response.ok || result?.code !== 0) throw new HighsfieldError(response, result)
    return result.data
  }

  #media(path) {
    const send = async (input, quote, signal) => {
      const {toJSON: ignored, ...params} = input
      const data = JSON.parse(JSON.stringify({...params, dry_run: quote}))
      checkText(data.model, 'model')
      checkText(data.prompt, 'prompt')
      if (quote) {
        delete data.requestId
        delete data.pricingRevision
        delete data.maxCredits
      } else {
        if (!/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(data.requestId))
          throw new TypeError('Expected a UUID requestId')
        if (!Number.isFinite(data.maxCredits) || data.maxCredits < 0)
          throw new TypeError('Invalid maxCredits')
        checkText(data.pricingRevision, 'pricingRevision')
      }
      return this.#request(path, JSON.stringify(data), signal)
    }
    return {
      quote: (input, signal) => send(input, true, signal),
      create: (input, signal) => send(input, false, signal)
    }
  }

  models(signal) { return this.#request('models', undefined, signal) }
  credits(signal) { return this.#request('credits', undefined, signal) }

  async upload(file, filename = file?.name || 'reference.png', signal) {
    if (!(file instanceof Blob)) throw new TypeError('Expected a Blob or File')
    if (file.size > 10 * 1024 * 1024) throw new RangeError('File exceeds 10 MiB')
    const form = new FormData()
    form.append('file', file, filename)
    return this.#request('uploads', form, signal)
  }

  async task(id, signal) {
    checkText(id, 'task id')
    if (id === '.' || id === '..') throw new TypeError('Invalid task id')
    return this.#request('tasks/' + encodeURIComponent(id), undefined, signal)
  }

  async *poll(id, {interval = 3000, signal = AbortSignal.timeout(600000)} = {}) {
    if (!Number.isInteger(interval) || interval < 3000 || interval > 2147483647)
      throw new RangeError('Invalid interval, minimum 3000 ms')
    for (;;) {
      signal.throwIfAborted()
      const task = await this.task(id, signal)
      yield task
      if (task.files?.length || /^(failed|success|succeeded|completed|cancelled|canceled|error)$/i.test(task.status)) return
      await pause(interval, undefined, {signal})
    }
  }
}
exports.Highsfield = Highsfield
exports.HighsfieldError = HighsfieldError

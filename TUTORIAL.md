# From a prompt to a finished Highsfield video

This walkthrough uses the [Highsfield API](https://highsfield.com/developers) from a Node.js terminal. You can stop after the quote without paying for a generation.

## 1. Choose a model

Install Node.js 20+ and run `npm install highsfield`. [Create a server key](https://highsfield.com/settings/apikeys) and inject it as `HIGHSFIELD_API_KEY` through your environment or secret manager. Save this as `catalog.mjs` and run `node catalog.mjs`.

```js
import { Highsfield } from 'highsfield'
const api = new Highsfield()
console.dir(await api.credits())
console.dir(await api.models(), { depth: null })
```

Pick a public video model ID that supports text input. Check its duration and aspect ratio options. Some models require a previous successful payment.

## 2. Quote and approve a video

Save this as `generate.mjs` and run `node generate.mjs YOUR_VIDEO_MODEL_ID`. Add any required model-specific options to input before quoting. Only typing YES submits a paid job.

```js
import { Highsfield } from 'highsfield'
import { randomUUID } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { createInterface } from 'node:readline/promises'

const api = new Highsfield()
const input = {
  model: process.argv[2],
  mode: 'generate',
  prompt: 'A red canoe drifts across a still lake as the camera slowly pulls back'
}
const quote = await api.videos.quote(input)
console.log('Estimated credits', quote.credits, 'Maximum', quote.maxCredits)
const terminal = createInterface({ input: process.stdin, output: process.stdout })
const answer = await terminal.question('Spend credits on this video? Type YES to proceed. ')
terminal.close()
if (answer === 'YES') {
  const job = {
    ...input,
    requestId: randomUUID(),
    pricingRevision: quote.pricingRevision,
    maxCredits: quote.maxCredits
  }
  const path = 'job-' + job.requestId + '.json'
  await writeFile(path, JSON.stringify(job), { flag: 'wx', mode: 0o600 })
  console.log('Saved submission', path)
  const receipt = await api.videos.create(job)
  console.log('Task ID', receipt.tasks[0].id)
}
```

Keep the saved job private. It contains the prompt and may include reference URLs. A quote does not reserve credits.

## 3. Retrieve the output

Save this as `watch.mjs`. Run `node watch.mjs TASK_ID` with the task ID printed above. You can restart this script without submitting another job.

```js
import { Highsfield } from 'highsfield'
const api = new Highsfield()
for await (const task of api.poll(process.argv[2], { interval: 5000 })) {
  console.log(task.status)
  if (task.files?.length) {
    console.dir(task.files)
    break
  }
}
```

Polling waits at least three seconds between reads and defaults to a ten-minute timeout. Stopping the watcher does not cancel the remote job. Use `await api.task(id)` for a single status check.

## 4. Edit a reference image

Save this as `edit.mjs` and run `node edit.mjs YOUR_EDIT_MODEL_ID` alongside a PNG you own. The example uploads a reference and requests a quote only.

```js
import { readFile } from 'node:fs/promises'
import { Highsfield } from 'highsfield'
const api = new Highsfield()
const png = new Blob([await readFile('canoe.png')], { type: 'image/png' })
const { urls } = await api.upload(png, 'canoe.png')
const input = {
  model: process.argv[2],
  mode: 'edit',
  referenceImageUrl: urls[0],
  prompt: 'Keep the canoe and change the sky to a pale winter sunrise'
}
const quote = await api.images.quote(input)
console.log(quote)
```

Use images up to 10 MiB and 40 megapixels. To submit the edit, adapt the approval block in step 2 to call `api.images.create(job)` with this input and quote.

## 5. Recover from a failed request

| Symptom | Action |
| --- | --- |
| HTTP 401 or 403 | Check the key, account and model access on [Highsfield](https://highsfield.com/). |
| HTTP 409 | Check for a conflicting UUID or stale quote. Review any new price before authorizing a new job. |
| HTTP 429 | Read HighsfieldError.retryAfter and wait before trying again. |
| Timeout or HTTP 503 during submission | If you have a task ID, resume watching it. Otherwise replay the saved submission with the same UUID and endpoint. |

For an uncertain video submission only, save this as `recover.mjs` and run `node recover.mjs job-UUID.json` using the original saved filename. This may submit the approved paid job if the first attempt never reached the server.

```js
import { readFile } from 'node:fs/promises'
import { Highsfield } from 'highsfield'
const api = new Highsfield()
const job = JSON.parse(await readFile(process.argv[2], 'utf8'))
const receipt = await api.videos.create(job)
console.log(receipt.tasks[0].id)
```

Running generate.mjs again creates a fresh UUID if approved and may charge you twice.

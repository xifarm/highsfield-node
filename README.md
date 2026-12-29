# Highsfield for Node.js

Generate images and videos with the [Highsfield API](https://highsfield.com/developers). Check the cost before submitting a job, upload a reference image, and stream task updates through an async iterator.

[Highsfield](https://highsfield.com/) · [API tutorial](./TUTORIAL.md) · [npm package](https://www.npmjs.com/package/highsfield) · [Get an API key](https://highsfield.com/settings/apikeys)

## Install

Use Node.js 20 or later. The SDK includes TypeScript declarations and has no runtime dependencies.

```sh
npm install highsfield
```

Set `HIGHSFIELD_API_KEY` in your server environment. The SDK also accepts `MEDIA_API_KEY` as a fallback. Keep keys out of browser bundles, logs and version control.

## Get a quote without spending credits

Save this as `quote.mjs`. Run `node quote.mjs` to list available models, then run `node quote.mjs YOUR_IMAGE_MODEL_ID` with an ID that supports text-to-image generation.

```js
import { Highsfield } from 'highsfield'

const api = new Highsfield()
const model = process.argv[2]
if (!model) {
  console.dir(await api.models(), { depth: null })
} else {
  const quote = await api.images.quote({
    model,
    mode: 'generate',
    prompt: 'A red canoe reflected in a mountain lake at dawn'
  })
  console.log({ credits: quote.credits, maximum: quote.maxCredits })
}
```

For CommonJS, use `const { Highsfield } = require('highsfield')` inside a Node.js project and put awaited calls in an async function.

## API at a glance

| Method | Result |
| --- | --- |
| `api.models()` | Live catalog with public model IDs and supported settings |
| `api.credits()` | Account balance |
| `api.upload(blob, filename)` | Reference image URLs for your account |
| `api.images.quote(input)` or `api.videos.quote(input)` | Estimated credits, price revision and charge limit |
| `api.images.create(submission)` or `api.videos.create(submission)` | Paid task receipt with a task ID |
| `api.task(id)` | One task snapshot |
| `api.poll(id)` | Async iterator over task snapshots |

The SDK returns the API's `data` field. Only submit after reviewing the quote. If a submission times out, reuse its exact body and UUID to avoid a second charge.

**Next step** — [Generate a video, edit an image and recover a pending job](./TUTORIAL.md).

## Development

Run `node --test` in the repository root. The tests use a mock transport and need no API key. See the [REST reference](https://highsfield.com/developers) for current model, account and upload limits.

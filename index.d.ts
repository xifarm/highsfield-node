export interface Generation {
  model: string
  prompt: string
  mode?: string
  aspectRatio?: string
  referenceImageUrl?: string
  [option: string]: unknown
}
export interface Quote {
  credits: number
  maxCredits: number
  pricingRevision: string
}
export type Submission = Generation & Pick<Quote, 'maxCredits'|'pricingRevision'> & {requestId:string}
export interface Receipt {tasks: Array<{id:string}>}
export interface Task {status?: string; files?: unknown[]; [key:string]: unknown}
export interface Media {
  quote(input: Generation, signal?: AbortSignal): Promise<Quote>
  create(input: Submission, signal?: AbortSignal): Promise<Receipt>
}
export class HighsfieldError extends Error {
  constructor(response: Response, body?: {message?:string;code?:number})
  status: number
  code?: number
  retryAfter: string | null
}
export class Highsfield {
  constructor(options?: {apiKey?: string; fetch?: typeof fetch})
  images: Media
  videos: Media
  models(signal?: AbortSignal): Promise<unknown>
  credits(signal?: AbortSignal): Promise<unknown>
  upload(file: Blob, filename?: string, signal?: AbortSignal): Promise<{urls:string[]}>
  task(id:string, signal?: AbortSignal): Promise<Task>
  poll(id:string, options?: {interval?:number; signal?:AbortSignal}): AsyncGenerator<Task>
}

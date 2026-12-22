import { type AxiosInstance, type AxiosProgressEvent, isAxiosError, isCancel } from 'axios'
import type { FileUpload, MediaKind, StoredFile } from '../../core/entities/messaging.js'

const enc = encodeURIComponent
const PARALLEL = 3
const TRIES = 5

export type FileSendOptions = {
  /** 0 to 1, as the parts leave. */
  onProgress?: (progress: number) => void
  /** Wait before a failed part is tried again; doubles each time. Default 1000 ms. */
  retryDelayMs?: number
}

/**
 * A file being sent in parts, several at once. `run` sends what is missing and completes it; after
 * a failure, `run` again sends only the rest. `cancel` stops it and forgets it on the server.
 */
export class ResumableUpload {
  private id: string | null = null
  private abort = new AbortController()
  private cancelled = false

  constructor(
    private readonly files: MessagingFilesRepository,
    private readonly storeId: string,
    private readonly file: Blob,
    private readonly kind: MediaKind,
    private readonly filename: string | undefined,
    private readonly options: FileSendOptions = {}
  ) {}

  async run(): Promise<StoredFile> {
    if (this.abort.signal.aborted && !this.cancelled) this.abort = new AbortController()
    const { signal } = this.abort
    const { files, storeId, file } = this
    const upload = this.id
      ? await files.state(storeId, this.id, signal)
      : await files.create(
          storeId,
          { kind: this.kind, size: file.size, filename: this.filename },
          signal
        )
    this.id = upload.id
    const slice = (part: number) =>
      file.slice(part * upload.part_size, Math.min((part + 1) * upload.part_size, file.size))
    const queue = [...upload.missing]
    let done = file.size - queue.reduce((sum, part) => sum + slice(part).size, 0)
    const moving = new Map<number, number>()
    const report = () => {
      const sent = done + [...moving.values()].reduce((a, b) => a + b, 0)
      this.options.onProgress?.(file.size === 0 ? 1 : Math.min(1, sent / file.size))
    }
    const lane = async () => {
      for (let part = queue.shift(); part !== undefined; part = queue.shift()) {
        const index = part
        const bytes = slice(index)
        await this.retrying(signal, () =>
          files.putPart(storeId, upload.id, index, bytes, {
            signal,
            onUploadProgress: (event) => {
              moving.set(index, Math.min(event.loaded, bytes.size))
              report()
            },
          })
        )
        moving.delete(index)
        done += bytes.size
        report()
      }
    }
    report()
    try {
      await Promise.all(Array.from({ length: PARALLEL }, lane))
    } catch (error) {
      // One lane gave up: the others stop too, so a later `run` is the only one sending.
      this.abort.abort()
      throw error
    }
    return this.retrying(signal, () => files.complete(storeId, upload.id, signal))
  }

  private async retrying<T>(signal: AbortSignal, call: () => Promise<T>): Promise<T> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await call()
      } catch (error) {
        const status = isAxiosError(error) ? error.response?.status : 0
        const passing = status === undefined || status === 429 || status >= 500
        if (isCancel(error) || !passing || attempt === TRIES) throw error
        const wait = (this.options.retryDelayMs ?? 1000) * 2 ** (attempt - 1)
        await new Promise((resolve) => setTimeout(resolve, wait))
        if (signal.aborted) throw error
      }
    }
  }

  async cancel(): Promise<void> {
    this.cancelled = true
    this.abort.abort()
    // The server forgets it by itself after two days.
    if (this.id) await this.files.discard(this.storeId, this.id).catch(() => undefined)
  }
}

/**
 * Files of the inbox: sent in parts of 512 KB, several at once, so a cut connection costs one part
 * and an upload goes on where it stopped; read back by their id.
 */
export class MessagingFilesRepository {
  constructor(private readonly client: AxiosInstance) {}

  private base(storeId: string) {
    return `/stores/${enc(storeId)}/messaging`
  }

  private upload(storeId: string, id: string) {
    return `${this.base(storeId)}/uploads/${enc(id)}`
  }

  /** A resumable send of `file`; call `run()`, then send a message with the stored file's id. */
  send(
    storeId: string,
    file: Blob,
    input: { kind: MediaKind; filename?: string },
    options?: FileSendOptions
  ): ResumableUpload {
    return new ResumableUpload(this, storeId, file, input.kind, input.filename, options)
  }

  async create(
    storeId: string,
    input: { kind: MediaKind; size: number; filename?: string },
    signal?: AbortSignal
  ): Promise<FileUpload> {
    const res = await this.client.post(`${this.base(storeId)}/uploads`, input, { signal })
    return res.data
  }

  async state(storeId: string, id: string, signal?: AbortSignal): Promise<FileUpload> {
    const res = await this.client.get(this.upload(storeId, id), { signal })
    return res.data
  }

  async putPart(
    storeId: string,
    id: string,
    part: number,
    bytes: Blob,
    options: { signal?: AbortSignal; onUploadProgress?: (event: AxiosProgressEvent) => void } = {}
  ): Promise<void> {
    await this.client.put(`${this.upload(storeId, id)}/parts/${part}`, bytes, {
      ...options,
      headers: { 'Content-Type': 'application/octet-stream' },
    })
  }

  /**
   * The stored file (`med_…`): checked, and made what the platforms take (a voice note becomes
   * OGG/Opus with its waveform).
   */
  async complete(storeId: string, id: string, signal?: AbortSignal): Promise<StoredFile> {
    const res = await this.client.post(`${this.upload(storeId, id)}/complete`, undefined, {
      signal,
    })
    return res.data
  }

  async discard(storeId: string, id: string): Promise<void> {
    await this.client.delete(this.upload(storeId, id))
  }

  /**
   * The bytes of a file of a message (`content.media`). `caf` repackages a voice note for Apple's
   * players, which do not read OGG.
   */
  async read(
    storeId: string,
    mediaId: string,
    options: {
      caf?: boolean
      signal?: AbortSignal
      onDownloadProgress?: (event: AxiosProgressEvent) => void
    } = {}
  ): Promise<Blob> {
    const { caf, ...rest } = options
    const res = await this.client.get(`${this.base(storeId)}/media/${enc(mediaId)}/content`, {
      ...rest,
      params: caf ? { as: 'caf' } : {},
      responseType: 'blob',
    })
    return res.data
  }
}

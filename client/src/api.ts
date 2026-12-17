const UNAVAILABLE_STATUSES = new Set([502, 503, 504])

function serverMessage(body: unknown): string | null {
  if (typeof body === 'object' && body !== null && 'message' in body && typeof body.message === 'string') {
    return body.message
  }
  return null
}

function fallbackMessage(status: number): string {
  if (UNAVAILABLE_STATUSES.has(status)) {
    return 'The server is unavailable right now. Please try again in a moment.'
  }
  return `Something went wrong (error ${status}). Please try again.`
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = options.body instanceof FormData ? undefined : { 'Content-Type': 'application/json' }

  let res: Response
  try {
    res = await fetch(path, {
      credentials: 'include',
      headers,
      ...options,
    })
  } catch (err) {
    if (err instanceof TypeError) {
      throw new Error("Can't reach the server. Check your connection and try again.", { cause: err })
    }
    throw err
  }

  const isJson = res.headers.get('content-type')?.includes('application/json') ?? false
  const body: unknown = isJson ? await res.json().catch(() => null) : null

  if (!res.ok) {
    throw new Error(serverMessage(body) ?? fallbackMessage(res.status))
  }
  if (res.status === 204) {
    return null as T
  }
  if (!isJson) {
    throw new Error('Unexpected response from the server. Please try again.')
  }
  return body as T
}

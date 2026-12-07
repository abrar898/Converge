interface RequestOptions {
  method?: string
  headers?: Record<string, string>
  body?: string
}

interface ApiResponse<T = unknown> {
  data: T
  status: number
}

/** Pull a readable message out of DRF's error shapes. */
function errorMessage(body: unknown, status: number): string {
  if (body && typeof body === 'object') {
    const b = body as Record<string, unknown>
    if (typeof b.error === 'string') return b.error
    if (typeof b.detail === 'string') return b.detail
    for (const value of Object.values(b)) {
      if (Array.isArray(value) && typeof value[0] === 'string') return value[0]
      if (typeof value === 'string') return value
    }
  }
  if (status >= 500) return 'The server had a problem. Please try again.'
  return 'Request failed'
}

class ApiClient {
  private csrfToken: string | null = null

  clearCsrfToken(): void {
    this.csrfToken = null
  }

  async getCsrfToken(): Promise<string> {
    if (this.csrfToken) return this.csrfToken

    const response = await fetch('/api/auth/csrf/', {
      credentials: 'include',
    })
    const data = await response.json()
    const token: string = data.csrfToken ?? ''
    this.csrfToken = token
    return token
  }

  private async send(url: string, options: RequestOptions, csrfToken: string): Promise<Response> {
    return fetch(url, {
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': csrfToken,
        ...options.headers,
      },
      body: options.body,
      credentials: 'include',
    })
  }

  async request<T>(url: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    let response = await this.send(url, options, await this.getCsrfToken())

    // A 403 may mean a stale CSRF token (e.g. after login): refresh once and retry.
    if (response.status === 403 && this.csrfToken && options.method && options.method !== 'GET') {
      this.csrfToken = null
      response = await this.send(url, options, await this.getCsrfToken())
    }

    if (!response.ok) {
      const body = await response.json().catch(() => null)
      throw new Error(errorMessage(body, response.status))
    }

    const text = await response.text()
    return { data: (text ? JSON.parse(text) : null) as T, status: response.status }
  }

  async get<T>(url: string): Promise<ApiResponse<T>> {
    return this.request<T>(url)
  }

  async post<T>(url: string, data?: unknown): Promise<ApiResponse<T>> {
    return this.request<T>(url, {
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    })
  }

  async patch<T>(url: string, data?: unknown): Promise<ApiResponse<T>> {
    return this.request<T>(url, {
      method: 'PATCH',
      body: data ? JSON.stringify(data) : undefined,
    })
  }

  async delete<T>(url: string): Promise<ApiResponse<T>> {
    return this.request<T>(url, { method: 'DELETE' })
  }
}

export const api = new ApiClient()

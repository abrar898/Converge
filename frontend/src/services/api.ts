interface RequestOptions {
  method?: string
  headers?: Record<string, string>
  body?: string
}

interface ApiResponse<T = unknown> {
  data: T
  status: number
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
    this.csrfToken = data.csrfToken
    return this.csrfToken
  }

  async request<T>(url: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    const csrfToken = await this.getCsrfToken()

    const response = await fetch(url, {
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': csrfToken,
        ...options.headers,
      },
      body: options.body,
      credentials: 'include',
    })

    if (!response.ok) {
      // If we get a 403, it might be a stale CSRF token - clear it and retry once
      if (response.status === 403 && this.csrfToken) {
        this.csrfToken = null
        const newCsrfToken = await this.getCsrfToken()

        const retryResponse = await fetch(url, {
          method: options.method || 'GET',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': newCsrfToken,
            ...options.headers,
          },
          body: options.body,
          credentials: 'include',
        })

        if (retryResponse.ok) {
          const data = await retryResponse.json()
          return { data, status: retryResponse.status }
        }

        const error = await retryResponse.json().catch(() => ({ error: 'Request failed' }))
        throw new Error(error.error || error.detail || 'Request failed')
      }

      const error = await response.json().catch(() => ({ error: 'Request failed' }))
      throw new Error(error.error || error.detail || 'Request failed')
    }

    const data = await response.json()
    return { data, status: response.status }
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

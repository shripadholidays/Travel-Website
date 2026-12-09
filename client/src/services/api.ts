import type { ApiResponse } from '@/types';
import { config } from '@/config';

export const API_BASE_URL = config.api.baseUrl;
const BASE_URL = API_BASE_URL;

class ApiError extends Error {
    status: number;
    errors?: { field: string; message: string }[];

    constructor(status: number, message: string, errors?: { field: string; message: string }[]) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.errors = errors;
    }
}

async function request<T>(
    endpoint: string,
    options: RequestInit = {},
): Promise<T> {
    const url = `${BASE_URL}${endpoint}`;

    const config: RequestInit = {
        credentials: 'include',
        headers: {
            'Content-Type': 'application/json',
            ...options.headers,
        },
        ...options,
    };

    // Don't set Content-Type for FormData (browser sets multipart boundary)
    if (options.body instanceof FormData) {
        const headers = { ...options.headers } as Record<string, string>;
        delete headers['Content-Type'];
        config.headers = headers;
    }

    // Never wait forever: a request that gets no answer ends with a clear message.
    // Uploads get longer. The server waking up from sleep can take up to about a minute.
    const limitMs = options.body instanceof FormData ? 120_000 : 45_000;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), limitMs);
    if (options.signal) options.signal.addEventListener('abort', () => controller.abort(), { once: true });
    config.signal = controller.signal;

    let response: Response;
    let json: ApiResponse<T>;
    try {
        response = await fetch(url, config);
        // Handle 204 No Content
        if (response.status === 204) return undefined as T;
        json = await response.json();
    } catch (err) {
        if (controller.signal.aborted && !options.signal?.aborted) {
            throw new ApiError(408, 'The server took too long to answer. Please check your connection and try again.');
        }
        if (err instanceof SyntaxError) throw new ApiError(502, 'The server sent an unexpected answer. Please try again.');
        if ((err as Error).name === 'AbortError') throw err;
        throw new ApiError(0, 'Could not reach the server. Please check your connection and try again.');
    } finally {
        clearTimeout(timer);
    }

    if (!response.ok || json.status === 'error' || json.status === 'fail') {
        // Redirect to login on 401
        if (response.status === 401) {
            window.dispatchEvent(new CustomEvent('auth:unauthorized'));
        }
        throw new ApiError(response.status, json.message, json.errors);
    }

    // A delete the server can still take back: offer Undo (see UndoToasts)
    const undo = (json.data as { undo?: { token?: unknown; expiresAt?: unknown } } | null)?.undo;
    if (undo && typeof undo.token === 'string' && typeof undo.expiresAt === 'string') {
        window.dispatchEvent(new CustomEvent('pyt:undo', { detail: { token: undo.token, expiresAt: undo.expiresAt, message: json.message } }));
    }

    return json.data;
}

// Convenience methods
const api = {
    get: <T>(endpoint: string) => request<T>(endpoint),

    post: <T>(endpoint: string, body?: unknown) =>
        request<T>(endpoint, {
            method: 'POST',
            body: body ? JSON.stringify(body) : undefined,
        }),

    put: <T>(endpoint: string, body?: unknown) =>
        request<T>(endpoint, {
            method: 'PUT',
            body: body ? JSON.stringify(body) : undefined,
        }),

    patch: <T>(endpoint: string, body?: unknown) =>
        request<T>(endpoint, {
            method: 'PATCH',
            body: body ? JSON.stringify(body) : undefined,
        }),

    delete: <T>(endpoint: string) =>
        request<T>(endpoint, { method: 'DELETE' }),
};

export { api, ApiError };

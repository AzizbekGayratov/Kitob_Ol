import axios, { AxiosError } from "axios";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api/v1",
  timeout: 15000,
});

type Tokens = { accessToken: string; refreshToken: string };
const KEY = "kitobol.tokens";

export const tokens = {
  get: (): Tokens | null => {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? "null");
    } catch {
      return null;
    }
  },
  set: (t: Tokens) => localStorage.setItem(KEY, JSON.stringify(t)),
  clear: () => localStorage.removeItem(KEY),
};

// Read the token on every request, so a fresh sign-in takes effect at once.
api.interceptors.request.use((config) => {
  const t = tokens.get();
  if (t) config.headers.Authorization = `Bearer ${t.accessToken}`;
  return config;
});

// When the short-lived access token expires, get a new one once and retry.
let refreshing: Promise<string | null> | null = null;
api.interceptors.response.use(undefined, async (error: AxiosError) => {
  const original = error.config as (typeof error.config & { _retried?: boolean }) | undefined;
  const t = tokens.get();
  if (error.response?.status !== 401 || !original || original._retried || !t) throw error;
  original._retried = true;
  refreshing ??= axios
    .post<Tokens>(`${api.defaults.baseURL}/auth/refresh`, { refreshToken: t.refreshToken })
    .then((r) => {
      tokens.set(r.data);
      return r.data.accessToken;
    })
    .catch(() => {
      tokens.clear();
      window.dispatchEvent(new Event("kitobol:signed-out"));
      return null;
    })
    .finally(() => {
      refreshing = null;
    });
  const fresh = await refreshing;
  if (!fresh) throw error;
  return api(original);
});

/** The message the API sent with an error, for showing to the user. */
export function errorMessage(e: unknown, fallback: string): string {
  if (axios.isAxiosError(e)) {
    const data = e.response?.data as { message?: string; fields?: { message: string }[] } | undefined;
    if (data?.fields?.length) return data.fields.map((f) => f.message).join(". ");
    if (data?.message) return data.message;
  }
  return fallback;
}

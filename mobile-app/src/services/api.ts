import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";

const TOKEN_KEY = "fithub_mobile_token";
const API_TIMEOUT_MS = 15000;
const IS_DEV = typeof __DEV__ !== "undefined" ? Boolean(__DEV__) : process.env.NODE_ENV !== "production";

export function isInvalidOrLoopbackUrl(url: string): boolean {
  if (!url) return true;
  if (/your_pc_ip|your-pc-ip|<.*?>|example\.com/i.test(url)) return true;
  const hostMatch = url.match(/^https?:\/\/([^/:?#]+)/i);
  const host = (hostMatch?.[1] || "").toLowerCase();
  if (!host || host === "127.0.0.1" || host === "localhost" || host === "0.0.0.0" || host === "::1" || !/^[a-z0-9.-]+$/i.test(host)) {
    return true;
  }
  return false;
}

export function isPrivateOrLocalNetworkHost(host: string): boolean {
  const h = (host || "").trim().toLowerCase();
  if (!h || h === "localhost" || h === "127.0.0.1" || h === "0.0.0.0" || h === "::1" || h.endsWith(".local")) {
    return true;
  }
  if (/^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h) || /^127\./.test(h)) {
    return true;
  }
  const match172 = h.match(/^172\.(\d{1,3})\./);
  if (match172) {
    const second = Number(match172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

export function isAllowedReleaseApiUrl(url: string): boolean {
  if (!url || !/^https:\/\/[^/:?#]+/i.test(url) || isInvalidOrLoopbackUrl(url)) {
    return false;
  }
  const hostMatch = url.match(/^https:\/\/([^/:?#]+)/i);
  const host = (hostMatch?.[1] || "").toLowerCase();
  return !isPrivateOrLocalNetworkHost(host);
}

export function resolveApiConfig(): { apiBase: string; configError: string | null } {
  const configured = (process.env.EXPO_PUBLIC_API_URL || "").trim().replace(/\/+$/, "");
  if (!IS_DEV) {
    if (!configured || !isAllowedReleaseApiUrl(configured)) {
      return {
        apiBase: "",
        configError:
          "Release build requires EXPO_PUBLIC_API_URL set to an HTTPS public FitHub API URL (http, localhost, and private LAN IPs are blocked).",
      };
    }
    return { apiBase: configured, configError: null };
  }
  if (configured && !isInvalidOrLoopbackUrl(configured)) {
    return { apiBase: configured, configError: null };
  }
  const hostUri = Constants.expoConfig?.hostUri || "";
  const host = hostUri.split(":")[0];
  if (host && host !== "127.0.0.1" && host !== "localhost") {
    return { apiBase: `http://${host}:8000`, configError: null };
  }
  return {
    apiBase: !isInvalidOrLoopbackUrl(configured) ? configured : "http://127.0.0.1:8000",
    configError: null,
  };
}

const API_CONFIG = resolveApiConfig();

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function formatApiErrorDetail(data: any, status: number): string {
  const envMsg = data?.error?.message;
  if (typeof envMsg === "string" && envMsg) return envMsg;
  const detail = data?.detail;
  if (typeof detail === "string" && detail) return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    return detail
      .map((item: any) => `${(item?.loc || []).slice(-1)[0] || "field"}: ${item?.msg || "Invalid value"}`)
      .join(" · ");
  }
  return `Request failed (${status})`;
}

export async function getStoredToken(): Promise<string> {
  if (Platform.OS === "web") {
    return (await AsyncStorage.getItem(TOKEN_KEY)) || "";
  }
  try {
    const secureTok = await SecureStore.getItemAsync(TOKEN_KEY);
    if (secureTok) return secureTok;
    const legacyTok = await AsyncStorage.getItem(TOKEN_KEY);
    if (legacyTok) {
      await SecureStore.setItemAsync(TOKEN_KEY, legacyTok);
      await AsyncStorage.removeItem(TOKEN_KEY);
      return legacyTok;
    }
    return "";
  } catch {
    return (await AsyncStorage.getItem(TOKEN_KEY)) || "";
  }
}

export async function setStoredToken(token: string): Promise<void> {
  if (Platform.OS === "web") {
    if (token) await AsyncStorage.setItem(TOKEN_KEY, token);
    else await AsyncStorage.removeItem(TOKEN_KEY);
    return;
  }
  try {
    if (token) {
      await SecureStore.setItemAsync(TOKEN_KEY, token);
    } else {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
    }
    await AsyncStorage.removeItem(TOKEN_KEY);
  } catch {
    if (token) await AsyncStorage.setItem(TOKEN_KEY, token);
    else await AsyncStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiRequest<T = any>(path: string, opts: RequestInit = {}): Promise<T> {
  if (API_CONFIG.configError || !API_CONFIG.apiBase) {
    throw new ApiError(API_CONFIG.configError || "FitHub API URL is not configured.", 0);
  }
  const token = await getStoredToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(opts.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${API_CONFIG.apiBase}${path}`, { ...opts, headers, signal: controller.signal });
  } catch (err: any) {
    const msg =
      err?.name === "AbortError"
        ? `Request to FitHub backend timed out (${API_CONFIG.apiBase}). Check that backend is running on port 8000 and phone & PC share Wi-Fi.`
        : `Cannot reach FitHub API at ${API_CONFIG.apiBase}. Make sure backend uvicorn is running on port 8000 and Windows Firewall allows connections.`;
    throw new ApiError(msg, 0);
  } finally {
    clearTimeout(timer);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith("/api/v1/auth/")) {
      await setStoredToken("");
    }
    throw new ApiError(formatApiErrorDetail(data, res.status), res.status);
  }
  return data as T;
}

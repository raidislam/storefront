import {
  errorResponseSchema,
  type LoginRequest,
  sessionUserSchema,
  storeListSchema,
  storeSchema,
  supportLogDetailSchema,
  type SupportLogListQuery,
  supportLogListResponseSchema,
  type UpdateKillSwitchRequest,
} from "contracts";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request(path: string, method = "GET", body?: object) {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      // The session is an HttpOnly cookie; no token is ever held in JavaScript.
      credentials: "include",
      cache: "no-store",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Cannot reach the server");
  }
  if (response.status === 204) return undefined;
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = errorResponseSchema.safeParse(data);
    throw new ApiError(response.status, error.success ? error.data.message : "Request failed");
  }
  return data;
}

export const api = {
  me: async () => sessionUserSchema.parse(await request("/auth/me")),
  login: async (credentials: LoginRequest) =>
    sessionUserSchema.parse(await request("/auth/login", "POST", credentials)),
  logout: async () => {
    await request("/auth/logout", "POST");
  },
  stores: async () => storeListSchema.parse(await request("/stores")),
  supportLogs: async ({
    storeId,
    status,
    cursor,
  }: Pick<SupportLogListQuery, "storeId" | "status" | "cursor">) => {
    const query = new URLSearchParams({ storeId });
    if (status) query.set("status", status);
    if (cursor) query.set("cursor", cursor);
    return supportLogListResponseSchema.parse(await request(`/support-logs?${query}`));
  },
  supportLog: async (id: string) =>
    supportLogDetailSchema.parse(await request(`/support-logs/${encodeURIComponent(id)}`)),
  updateKillSwitch: async (storeId: string, changes: UpdateKillSwitchRequest) =>
    storeSchema.parse(
      await request(`/stores/${encodeURIComponent(storeId)}/kill-switch`, "PATCH", changes),
    ),
};

export const isUnauthorized = (error: unknown) =>
  error instanceof ApiError && error.status === 401;

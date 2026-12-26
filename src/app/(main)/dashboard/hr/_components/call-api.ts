type Result<T> = { ok: true; data: T } | { ok: false; message: string };

/** Calls one of the app's own endpoints. Every failure comes back as a message people can read. */
export async function callApi<T>(
  path: string,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  body?: unknown,
): Promise<Result<T>> {
  try {
    const response = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = (await response.json().catch(() => ({}))) as T & { message?: string };
    return response.ok
      ? { ok: true, data }
      : { ok: false, message: data.message ?? "Something went wrong. Try again." };
  } catch {
    return { ok: false, message: "No connection. Check your internet and try again." };
  }
}

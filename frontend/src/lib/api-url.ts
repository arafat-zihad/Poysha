export const localApiUrl = "http://localhost:5001";

export function directApiUrl() {
  return process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, "") || undefined;
}

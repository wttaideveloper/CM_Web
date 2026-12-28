/** Returns the exact Shell origins allowed to make same-origin BFF mutations. */
export function getAllowedShellOrigins(): ReadonlySet<string> {
  const origins = new Set<string>();
  const configuredOrigin = process.env.NEXT_PUBLIC_SHELL_ORIGIN?.trim();
  if (configuredOrigin) {
    try {
      const url = new URL(configuredOrigin);
      if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) return origins;
      if (process.env.NODE_ENV === "production" && url.protocol !== "https:") return origins;
      origins.add(url.origin);
    } catch {
      return origins;
    }
  } else if (process.env.NODE_ENV !== "production") {
    origins.add("http://localhost:3000");
    origins.add("http://127.0.0.1:3000");
  }
  return origins;
}

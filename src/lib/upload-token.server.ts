/** Porovná kľúč z hlavičky (Authorization: Bearer … alebo X-Api-Key) s očakávaným, v konštantnom čase. */
export function tokenMatches(request: Request, expected: string | undefined): boolean {
  if (!expected || expected.length < 24) return false;
  const got =
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    request.headers.get("x-api-key") ??
    "";
  if (got.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

/** Overí Bearer token ALADIN_UPLOAD_TOKEN (rovnaký v Lovable aj v GitHub secrets). */
export function uploadAuthorized(request: Request): boolean {
  return tokenMatches(request, process.env.ALADIN_UPLOAD_TOKEN);
}

/** Kľúč pre AI agenta Muse (aktuality) – samostatný, aby sa dal kedykoľvek zrušiť. */
export function museAuthorized(request: Request): boolean {
  return tokenMatches(request, process.env.MUSE_API_KEY);
}

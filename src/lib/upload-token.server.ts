/** Overí Bearer token ALADIN_UPLOAD_TOKEN (rovnaký v Lovable aj v GitHub secrets). */
export function uploadAuthorized(request: Request): boolean {
  const expected = process.env.ALADIN_UPLOAD_TOKEN;
  if (!expected || expected.length < 24) return false;
  const got = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (got.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

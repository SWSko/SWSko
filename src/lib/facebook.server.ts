/** Meta Graph API helper for posting to a Facebook Page. */

export const FB_API_VERSION = "v22.0";

export type FacebookPublishResult =
  | { ok: true; postId: string }
  | { ok: false; error: string };

export async function publishArticleToFacebook(params: {
  pageId: string;
  pageAccessToken: string;
  title: string;
  message: string;
  link: string;
}): Promise<FacebookPublishResult> {
  const url = new URL(
    `https://graph.facebook.com/${FB_API_VERSION}/${encodeURIComponent(params.pageId)}/feed`,
  );
  url.searchParams.set("access_token", params.pageAccessToken);
  url.searchParams.set("message", `${params.title}\n\n${params.message}`);
  url.searchParams.set("link", params.link);

  const res = await fetch(url.toString(), {
    method: "POST",
    headers: { Accept: "application/json" },
  });

  const json = (await res.json()) as { id?: string; error?: { message: string } };
  if (!res.ok) {
    return { ok: false, error: json.error?.message ?? `HTTP ${res.status}` };
  }
  if (!json.id || typeof json.id !== "string") {
    return { ok: false, error: "Facebook nevrátil ID príspevku." };
  }
  return { ok: true, postId: json.id };
}

/** Reads Facebook secrets only when a server boundary is already active. */
export function getFacebookCredentials(): {
  pageId: string | null;
  pageAccessToken: string | null;
} {
  return {
    pageId: process.env["FB_PAGE_ID"] ?? null,
    pageAccessToken: process.env["FB_PAGE_ACCESS_TOKEN"] ?? null,
  };
}

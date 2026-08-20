/** Meta Graph API helper for posting to a Facebook Page. */

export const FB_API_VERSION = "v22.0";

export type FacebookPublishResult =
  | { ok: true; postId: string }
  | { ok: false; error: string };

/** Prekladá surové chyby z Graph API do zrozumiteľných hlášok. */
export function friendlyFacebookError(raw: string, code?: number): string {
  const t = raw.toLowerCase();
  if (code === 190 || t.includes("session has expired") || t.includes("access token")) {
    return "Facebook token vypršal alebo je neplatný — vygeneruj nový podľa návodu a ulož ho znova.";
  }
  if (code === 200 || t.includes("permission")) {
    return "Aplikácii chýbajú oprávnenia (pages_manage_posts, pages_read_engagement, pages_show_list).";
  }
  if (code === 100 && t.includes("nonexisting field")) {
    return "Nesprávne Page ID alebo typ tokenu — skontroluj, že ide o Page token pre správnu stránku.";
  }
  if (code === 197) {
    return "Facebook odmietol prázdny príspevok — chýba text správy.";
  }
  return raw;
}

export type FacebookConnectionTest =
  | { ok: true; pageId: string; pageName: string }
  | { ok: false; error: string };

/**
 * Zistí skutočné Page ID priamo z tokenu. Ak je v nastaveniach uložené
 * nesprávne ID (napr. App ID), použije sa ID stránky, ku ktorej token patrí.
 */
export async function resolveFacebookPageId(
  pageAccessToken: string,
  configuredPageId: string,
): Promise<string> {
  try {
    const url = new URL(`https://graph.facebook.com/${FB_API_VERSION}/debug_token`);
    url.searchParams.set("input_token", pageAccessToken);
    url.searchParams.set("access_token", pageAccessToken);
    const res = await fetch(url.toString(), { headers: { Accept: "application/json" } });
    const json = (await res.json()) as {
      data?: { type?: string; profile_id?: string };
    };
    if (json.data?.type === "PAGE" && json.data.profile_id) {
      return json.data.profile_id;
    }
  } catch {
    // ticho — použijeme nastavené ID
  }
  return configuredPageId;
}

/** Overí token bez publikovania — načíta názov prepojenej stránky. */
export async function testFacebookConnection(params: {
  pageId: string;
  pageAccessToken: string;
}): Promise<FacebookConnectionTest> {
  const pageId = await resolveFacebookPageId(params.pageAccessToken, params.pageId);
  const url = new URL(
    `https://graph.facebook.com/${FB_API_VERSION}/${encodeURIComponent(pageId)}`,
  );
  url.searchParams.set("fields", "id,name");
  url.searchParams.set("access_token", params.pageAccessToken);

  try {
    const res = await fetch(url.toString(), { headers: { Accept: "application/json" } });
    const json = (await res.json()) as {
      id?: string;
      name?: string;
      error?: { message: string; code?: number };
    };
    if (!res.ok || json.error) {
      return {
        ok: false,
        error: friendlyFacebookError(json.error?.message ?? `HTTP ${res.status}`, json.error?.code),
      };
    }
    if (!json.id || !json.name) {
      return { ok: false, error: "Facebook nevrátil údaje o stránke." };
    }
    return { ok: true, pageId: json.id, pageName: json.name };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Nepodarilo sa spojiť s Facebookom.",
    };
  }
}

export async function publishArticleToFacebook(params: {
  pageId: string;
  pageAccessToken: string;
  title: string;
  message: string;
  link: string;
}): Promise<FacebookPublishResult> {
  const pageId = await resolveFacebookPageId(params.pageAccessToken, params.pageId);
  const url = new URL(
    `https://graph.facebook.com/${FB_API_VERSION}/${encodeURIComponent(pageId)}/feed`,
  );
  url.searchParams.set("access_token", params.pageAccessToken);
  url.searchParams.set("message", `${params.title}\n\n${params.message}`);
  url.searchParams.set("link", params.link);

  const res = await fetch(url.toString(), {
    method: "POST",
    headers: { Accept: "application/json" },
  });

  const json = (await res.json()) as {
    id?: string;
    error?: { message: string; code?: number };
  };
  if (!res.ok || json.error) {
    return {
      ok: false,
      error: friendlyFacebookError(json.error?.message ?? `HTTP ${res.status}`, json.error?.code),
    };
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

/** Uverejní príspevok s fotkou (multipart upload) na FB stránku. */
export async function publishPhotoToFacebook(params: {
  pageId: string;
  pageAccessToken: string;
  png: Uint8Array;
  caption: string;
  filename?: string;
}): Promise<FacebookPublishResult> {
  const pageId = await resolveFacebookPageId(params.pageAccessToken, params.pageId);
  const form = new FormData();
  form.append("caption", params.caption);
  form.append("access_token", params.pageAccessToken);
  form.append(
    "source",
    new Blob([params.png as unknown as BlobPart], { type: "image/png" }),
    params.filename ?? "sws.png",
  );

  const res = await fetch(
    `https://graph.facebook.com/${FB_API_VERSION}/${encodeURIComponent(pageId)}/photos`,
    { method: "POST", body: form, headers: { Accept: "application/json" } },
  );
  const json = (await res.json()) as {
    id?: string;
    post_id?: string;
    error?: { message: string; code?: number };
  };
  if (!res.ok || json.error) {
    return {
      ok: false,
      error: friendlyFacebookError(json.error?.message ?? `HTTP ${res.status}`, json.error?.code),
    };
  }
  const id = json.post_id ?? json.id;
  if (!id) return { ok: false, error: "Facebook nevrátil ID príspevku." };
  return { ok: true, postId: id };
}

/**
 * Pridá komentár pod príspevok. Používame na odkaz a hashtagy, ktoré
 * v hlavnom texte znižujú dosah príspevku.
 */
export async function commentOnFacebookPost(params: {
  pageAccessToken: string;
  postId: string;
  message: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const url = new URL(
      `https://graph.facebook.com/${FB_API_VERSION}/${encodeURIComponent(params.postId)}/comments`,
    );
    url.searchParams.set("access_token", params.pageAccessToken);
    url.searchParams.set("message", params.message);
    const res = await fetch(url.toString(), {
      method: "POST",
      headers: { Accept: "application/json" },
    });
    const json = (await res.json()) as { id?: string; error?: { message: string; code?: number } };
    if (!res.ok || json.error) {
      return {
        ok: false,
        error: friendlyFacebookError(json.error?.message ?? `HTTP ${res.status}`, json.error?.code),
      };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Komentár sa nepodarilo pridať." };
  }
}

/** Nahrá fotku bez uverejnenia — vráti media_fbid pre album/viacfotkový post. */
export async function uploadUnpublishedPhoto(params: {
  pageId: string;
  pageAccessToken: string;
  png: Uint8Array;
  filename?: string;
}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const form = new FormData();
  form.append("published", "false");
  form.append("access_token", params.pageAccessToken);
  form.append(
    "source",
    new Blob([params.png as unknown as BlobPart], { type: "image/png" }),
    params.filename ?? "sws.png",
  );
  const res = await fetch(
    `https://graph.facebook.com/${FB_API_VERSION}/${encodeURIComponent(params.pageId)}/photos`,
    { method: "POST", body: form, headers: { Accept: "application/json" } },
  );
  const json = (await res.json()) as { id?: string; error?: { message: string; code?: number } };
  if (!res.ok || json.error || !json.id) {
    return {
      ok: false,
      error: friendlyFacebookError(json.error?.message ?? `HTTP ${res.status}`, json.error?.code),
    };
  }
  return { ok: true, id: json.id };
}

/** Uverejní jeden príspevok s viacerými fotkami naraz. */
export async function publishMultiPhotoPost(params: {
  pageId: string;
  pageAccessToken: string;
  photos: { png: Uint8Array; filename?: string }[];
  message: string;
}): Promise<FacebookPublishResult> {
  const pageId = await resolveFacebookPageId(params.pageAccessToken, params.pageId);
  if (!params.photos.length) return { ok: false, error: "Žiadne fotky na uverejnenie." };

  const ids: string[] = [];
  for (const p of params.photos) {
    const up = await uploadUnpublishedPhoto({
      pageId,
      pageAccessToken: params.pageAccessToken,
      png: p.png,
      filename: p.filename,
    });
    if (!up.ok) return { ok: false, error: up.error };
    ids.push(up.id);
  }

  const body = new URLSearchParams();
  body.set("access_token", params.pageAccessToken);
  body.set("message", params.message);
  ids.forEach((id, i) => body.set(`attached_media[${i}]`, JSON.stringify({ media_fbid: id })));

  const res = await fetch(
    `https://graph.facebook.com/${FB_API_VERSION}/${encodeURIComponent(pageId)}/feed`,
    {
      method: "POST",
      body,
      headers: { Accept: "application/json", "content-type": "application/x-www-form-urlencoded" },
    },
  );
  const json = (await res.json()) as {
    id?: string;
    error?: { message: string; code?: number };
  };
  if (!res.ok || json.error || !json.id) {
    return {
      ok: false,
      error: friendlyFacebookError(json.error?.message ?? `HTTP ${res.status}`, json.error?.code),
    };
  }
  return { ok: true, postId: json.id };
}

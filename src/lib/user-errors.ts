/** Preklad chýb na vetu, ktorej rozumie bežný návštevník. */

const OFFLINE = "Nepodarilo sa spojiť so serverom. Skontroluj internet a skús to znova.";

/** Hlášky prihlasovania podľa kódu chyby. */
const AUTH: Record<string, string> = {
  invalid_credentials: "Nesprávny e-mail alebo heslo.",
  email_not_confirmed: "Najprv potvrď svoj e-mail – klikni na odkaz, ktorý sme ti poslali.",
  user_already_exists: "Tento e-mail je už zaregistrovaný. Skús sa prihlásiť.",
  email_exists: "Tento e-mail je už zaregistrovaný. Skús sa prihlásiť.",
  weak_password: "Heslo je príliš jednoduché. Zvoľ dlhšie, s písmenami aj číslicami.",
  same_password: "Nové heslo musí byť iné ako doterajšie.",
  over_request_rate_limit: "Priveľa pokusov. Skús to prosím o pár minút.",
  over_email_send_rate_limit: "E-mail sme ti nedávno poslali. Ďalší si vypýtaj o pár minút.",
  email_address_invalid: "Zadaj platný e-mail.",
  validation_failed: "Skontroluj, či je e-mail napísaný správne.",
  user_banned: "Tento účet je zablokovaný. Napíš na info@swsko.sk.",
  signup_disabled: "Registrácia je teraz vypnutá. Skús to neskôr.",
  otp_expired: "Odkaz z e-mailu už neplatí. Vyžiadaj si nový.",
  session_not_found: "Prihlásenie vypršalo. Prihlás sa znova.",
  session_expired: "Prihlásenie vypršalo. Prihlás sa znova.",
};

/** Staršie odpovede nemajú kód, spoznáme ich podľa textu. */
const AUTH_TEXT: [RegExp, string][] = [
  [/invalid login credentials/i, "invalid_credentials"],
  [/email not confirmed/i, "email_not_confirmed"],
  [/already registered/i, "user_already_exists"],
  [/should be different|same password/i, "same_password"],
  [/weak|at least \d+ characters/i, "weak_password"],
  [/rate limit|security purposes|too many/i, "over_request_rate_limit"],
  [/expired|invalid.*(token|link)/i, "otp_expired"],
  [/session missing/i, "session_expired"],
];

const parts = (err: unknown) => {
  const e = (err ?? {}) as { message?: unknown; code?: unknown; name?: unknown };
  return {
    message: typeof e.message === "string" ? e.message : "",
    code: typeof e.code === "string" ? e.code : "",
    name: typeof e.name === "string" ? e.name : "",
  };
};

const isOffline = (message: string, name: string) =>
  name === "AuthRetryableFetchError" ||
  /failed to fetch|networkerror|load failed|network request failed/i.test(message);

/** Naše hlášky sú po slovensky, technické po anglicky – tie návštevník vidieť nemá. */
const isSlovak = (text: string) => /[áäčďéíĺľňóôŕšťúýž]/i.test(text) && !/^[[{]/.test(text.trim());

/** Chyba serverovej funkcie: naša slovenská veta, inak `fallback`. */
export function userError(err: unknown, fallback: string): string {
  const { message, name } = parts(err);
  if (isOffline(message, name)) return OFFLINE;
  if (isSlovak(message)) return message;
  // zlý vstup formulára príde ako zoznam chýb v JSON
  if (message.trim().startsWith("[")) {
    try {
      const issues = JSON.parse(message) as { message?: string }[];
      const own = issues.find((i) => i.message && isSlovak(i.message))?.message;
      if (own) return own;
    } catch {
      // nie je to zoznam chýb
    }
  }
  return fallback;
}

/** Chyba prihlasovania, registrácie alebo zmeny hesla. */
export function authError(err: unknown, fallback: string): string {
  const { message, code } = parts(err);
  if (AUTH[code]) return AUTH[code];
  const known = AUTH_TEXT.find(([re]) => re.test(message))?.[1];
  if (known) return AUTH[known]!;
  return userError(err, fallback);
}

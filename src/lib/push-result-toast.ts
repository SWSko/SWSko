import { toast } from "sonner";
import { describePushResult, type PublishPushResult } from "@/lib/push-result";

/** Rozošle upozornenie a redaktorovi ukáže výsledok; chyba nezhodí už uložený obsah. */
export async function notifyWithToast(send: () => Promise<PublishPushResult>): Promise<void> {
  try {
    const { ok, text } = describePushResult(await send());
    if (ok) toast.success(text, { duration: 8000 });
    else toast.warning(text, { duration: 15000 });
  } catch (err) {
    console.error(err);
    toast.error("Obsah je uložený, ale upozornenie sa nepodarilo odoslať.", { duration: 15000 });
  }
}

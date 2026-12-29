import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Mail, Link2, Share2 } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/i18n";

/** Znovupoužiteľný panel na zdieľanie cez sociálne siete, e-mail alebo kopírovanie odkazu. */
export default function ShareButtons({
  url,
  title,
  description,
  variant = "default",
  showLabel = true,
  className,
}: {
  url: string;
  title?: string;
  description?: string;
  /** button = jedno tlačidlo „Zdieľať“ s ponukou */
  variant?: "default" | "inline" | "compact" | "button";
  showLabel?: boolean;
  className?: string;
}) {
  const t = useT();
  const [canShare, setCanShare] = useState(false);

  useEffect(() => {
    setCanShare(
      typeof navigator !== "undefined" &&
        "share" in navigator &&
        typeof navigator.share === "function",
    );
  }, []);

  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title ?? "");
  const encodedDesc = encodeURIComponent(description ?? "");

  const shareLinks = [
    {
      key: "facebook",
      label: "Facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
      icon: FacebookIcon,
      color: "hover:bg-[#1877F2]/15 hover:text-[#1877F2]",
    },
    {
      key: "whatsapp",
      label: "WhatsApp",
      href: `https://api.whatsapp.com/send?text=${encodedTitle ? encodedTitle + "%20" : ""}${encodedUrl}`,
      icon: WhatsAppIcon,
      color: "hover:bg-[#25D366]/15 hover:text-[#25D366]",
    },
    {
      key: "messenger",
      label: "Messenger",
      href: `https://www.facebook.com/dialog/send?app_id=363771560656578&link=${encodedUrl}&redirect_uri=${encodedUrl}`,
      icon: MessengerIcon,
      color: "hover:bg-[#00B2FF]/15 hover:text-[#00B2FF]",
    },
    {
      key: "email",
      label: "E-mail",
      href: `mailto:?subject=${encodedTitle}&body=${encodedDesc}%0A%0A${encodedUrl}`,
      icon: Mail,
      color: "hover:bg-primary/15 hover:text-primary",
    },
  ];

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t("report.share.copied"));
    } catch {
      toast.error(t("report.share.copyFailed"));
    }
  }

  async function handleNativeShare() {
    if (!navigator.share) return;
    try {
      await navigator.share({ title: title || "Severe Weather Slovakia", text: description, url });
    } catch (err) {
      // Užívateľ zrušil zdieľanie — netreba hlásiť chybu.
      if (err instanceof Error && err.name === "AbortError") return;
      toast.error(t("report.share.shareFailed"));
    }
  }

  if (variant === "button") {
    const trigger = (
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={className}
        onClick={canShare ? handleNativeShare : undefined}
      >
        <Share2 className="h-4 w-4" />
        {t("report.share.share")}
      </Button>
    );
    // telefón má vlastnú ponuku na zdieľanie
    if (canShare) return trigger;
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {shareLinks.map(({ key, label, href, icon: Icon }) => (
            <DropdownMenuItem key={key} asChild>
              <a href={href} target="_blank" rel="noopener noreferrer">
                <Icon className="h-4 w-4" />
                {label}
              </a>
            </DropdownMenuItem>
          ))}
          <DropdownMenuItem onSelect={() => void copyLink()}>
            <Link2 className="h-4 w-4" />
            {t("report.share.copyLink")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  const isCompact = variant === "compact";
  const isInline = variant === "inline";

  const baseWrap = isInline
    ? "inline-flex items-center gap-1"
    : "flex flex-wrap items-center gap-2";

  return (
    <div className={`${baseWrap} ${className ?? ""}`}>
      {showLabel && !isInline && (
        <span className="text-sm text-muted-foreground">
          {isCompact ? "" : t("report.share.label")}
        </span>
      )}

      {canShare && (
        <Button
          type="button"
          variant="outline"
          size="icon"
          title={t("report.share.share")}
          onClick={handleNativeShare}
          className="border-border/60 bg-card/60 hover:bg-primary/15 hover:text-primary"
        >
          <Share2 className="h-4 w-4" />
          <span className="sr-only">{t("report.share.share")}</span>
        </Button>
      )}

      {shareLinks.map(({ key, label, href, icon: Icon, color }) => (
        <Button
          key={key}
          type="button"
          variant="outline"
          size="icon"
          asChild
          title={label}
          className={`border-border/60 bg-card/60 ${color} ${isCompact ? "h-8 w-8" : ""}`}
        >
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("report.share.shareOn", { name: label })}
          >
            <Icon className="h-4 w-4" />
            <span className="sr-only">{label}</span>
          </a>
        </Button>
      ))}

      <Button
        type="button"
        variant="outline"
        size="icon"
        title={t("report.share.copyLink")}
        onClick={copyLink}
        className={`border-border/60 bg-card/60 hover:bg-primary/15 hover:text-primary ${isCompact ? "h-8 w-8" : ""}`}
      >
        <Link2 className="h-4 w-4" />
        <span className="sr-only">{t("report.share.copyLink")}</span>
      </Button>
    </div>
  );
}

function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
    </svg>
  );
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

function MessengerIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 0C5.373 0 0 4.975 0 11.111c0 3.497 1.744 6.616 4.472 8.652V24l4.086-2.242c1.09.301 2.246.464 3.442.464 6.627 0 12-4.975 12-11.111C24 4.975 18.627 0 12 0zm1.193 14.963l-3.056-3.26-5.963 3.26 6.559-6.963 3.13 3.26 5.889-3.26-6.559 6.963z" />
    </svg>
  );
}

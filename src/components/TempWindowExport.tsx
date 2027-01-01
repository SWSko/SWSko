import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { MapAction } from "@/components/MapActions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Moon, Sun } from "lucide-react";
import { toast } from "sonner";
import SocialDownloadButtons from "@/components/SocialDownloadButtons";
import { getTempWindowExtremes } from "@/lib/temp-window.functions";
import {
  renderTempWindowImage,
  tempWindowFilename,
  type RenderTempWindowInput,
} from "@/lib/temp-window-image";
import { renderTempWindowStoryImage } from "@/lib/temp-window-image-story";

/** Admin export: nočné minimá (ráno) a denné maximá (večer) s dvoma zvýraznenými lokalitami. */
export default function TempWindowExport() {
  const fetchWindow = useServerFn(getTempWindowExtremes);
  const [mode, setMode] = useState<"night" | "day">("night");
  const [busy, setBusy] = useState<"night" | "day" | null>(null);
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<{ dataUrl: string; blob: Blob } | null>(null);
  const [input, setInput] = useState<RenderTempWindowInput | null>(null);

  const generate = async (next: "night" | "day") => {
    setBusy(next);
    try {
      const data = await fetchWindow({ data: { mode: next } });
      if (!data.stations.length) {
        toast.error("Pre zvolené obdobie zatiaľ nemáme merania.");
        return;
      }
      setMode(next);
      setInput(data);
      setPreview(await renderTempWindowImage(data));
      setOpen(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Obrázok sa nepodarilo vytvoriť.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <MapAction
        label="Nočné minimá"
        menuLabel="Obrázok: nočné minimá"
        order={10}
        icon={Moon}
        busy={busy === "night"}
        disabled={busy !== null}
        onSelect={() => void generate("night")}
      />
      <MapAction
        label="Denné maximá"
        menuLabel="Obrázok: denné maximá"
        order={20}
        icon={Sun}
        busy={busy === "day"}
        disabled={busy !== null}
        onSelect={() => void generate("day")}
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{mode === "night" ? "Nočné minimá" : "Denné maximá"}</DialogTitle>
            <DialogDescription>
              Na mape sú zvýraznené dve lokality — najteplejšia a najchladnejšia. Stiahnuť môžete vo
              formáte pre Facebook (1200 × 1200) alebo Instagram Story (1080 × 1920).
            </DialogDescription>
          </DialogHeader>
          {preview ? (
            <img
              src={preview.dataUrl}
              alt="Náhľad grafiky s teplotnými extrémami"
              className="w-full rounded-lg border border-border"
            />
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Zavrieť
            </Button>
            <SocialDownloadButtons
              preview={preview}
              filename={tempWindowFilename(mode)}
              renderStory={input ? () => renderTempWindowStoryImage(input) : undefined}
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

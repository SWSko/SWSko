import { z } from "zod";

/** Tvar hlásenia z databázy. Samostatne, aby sa zod neposielal do prehliadača s každou stránkou. */
export const reportSchema = z.object({
  id: z.string(),
  typ_javu: z.string(),
  lokalita: z.string(),
  okres: z.string().nullable(),
  text_hlasenia: z.string().nullable(),
  obrazok_url: z.string().nullable(),
  // ID autora sa verejne neposiela (klient ho nepotrebuje)
  author_id: z
    .string()
    .nullable()
    .optional()
    .transform((): string | null => null),
  author_name: z.string().nullable(),
  lat: z
    .union([z.number(), z.string()])
    .nullable()
    .transform((v) => (v === null ? null : Number(v))),
  lon: z
    .union([z.number(), z.string()])
    .nullable()
    .transform((v) => (v === null ? null : Number(v))),
  created_at: z.string(),
  is_auto: z
    .boolean()
    .nullable()
    .optional()
    .transform((v) => v ?? false),
  // predĺženie platnosti (hmla, poľadovica); staršie a archivované hlásenia ho nemajú
  valid_until: z.string().nullable().optional(),
  confirm_count: z.number().nullable().optional(),
  confirm_note: z.string().nullable().optional(),
});

export type Report = z.infer<typeof reportSchema>;

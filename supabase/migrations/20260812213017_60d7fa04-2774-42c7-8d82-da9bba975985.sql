update public.articles
set content = replace(
  content,
  E'Najsilnejší nameraný náraz',
  E'Hlásenia podľa okresov:\n• Gelnica: Silný vietor ×13\n• Liptovský Mikuláš: Silný vietor ×4\n• Košice IV: Silný vietor ×3\n• Brezno: Silný vietor ×2\n• Humenné: Silný vietor\n• Trebišov: Silný vietor\n• Martin: Iné\n\nNajsilnejší nameraný náraz'
)
where slug = 'suhrn-pocasia-2026-08-12';
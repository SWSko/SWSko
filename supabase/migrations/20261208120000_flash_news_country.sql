-- Flash správy podľa krajiny: SK/CZ/AT/PL/HU, 'ALL' = zobrazí sa vo všetkých krajinách.
ALTER TABLE public.flash_news ADD COLUMN IF NOT EXISTS country text NOT NULL DEFAULT 'SK';

ALTER TABLE public.flash_news DROP CONSTRAINT IF EXISTS flash_news_country_check;
ALTER TABLE public.flash_news ADD CONSTRAINT flash_news_country_check
  CHECK (country IN ('SK', 'CZ', 'AT', 'PL', 'HU', 'ALL'));

-- doplnenie starších záznamov podľa odkazu (/cz/…) alebo prípony v texte
UPDATE public.flash_news SET country = 'CZ' WHERE link LIKE '/cz/%' OR message LIKE '%(Česko)%';
UPDATE public.flash_news SET country = 'AT' WHERE link LIKE '/at/%' OR message LIKE '%(Rakúsko)%';
UPDATE public.flash_news SET country = 'PL' WHERE link LIKE '/pl/%' OR message LIKE '%(Poľsko)%';
UPDATE public.flash_news SET country = 'HU' WHERE link LIKE '/hu/%' OR message LIKE '%(Maďarsko)%';

CREATE INDEX IF NOT EXISTS idx_flash_news_country_published
  ON public.flash_news (country, published_at DESC);

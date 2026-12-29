-- Pozor na poradie: najprv zverejniť web (Publish), až potom spustiť túto migráciu.
-- Heslá SWSkopédie, ktorým editor vytvoril adresu len z prvého písmena, dostanú adresu z nadpisu.
-- Staré adresy presmeruje web (src/lib/renamed-slugs.ts).
UPDATE public.encyclopedia_entries e
SET slug = v.new_slug
FROM (VALUES
  ('d', 'ako-vznika-downburst'),
  ('h', 'hmla-z-vyparovania'),
  ('k', 'kelvin-helmholtzova-oblacnost'),
  ('o', 'okluzny-front'),
  ('p', 'pileus'),
  ('r', 'rusenia-meteorologickych-radarov'),
  ('t', 'teplotna-inverzia')
) AS v(old_slug, new_slug)
WHERE e.slug = v.old_slug
  AND NOT EXISTS (SELECT 1 FROM public.encyclopedia_entries x WHERE x.slug = v.new_slug);

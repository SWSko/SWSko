alter table public.flash_news
  add column if not exists source text not null default 'manual';

create index if not exists idx_flash_news_source
  on public.flash_news(source);

update public.flash_news
  set source = 'article'
  where source = 'manual'
    and link like '/aktuality/%';

update public.flash_news
  set source = 'forecast'
  where source = 'manual'
    and link like '/predpovede/%';

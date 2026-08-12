update public.articles
set content = replace(content, 'Najsilnejší nameraný náraz vetra dosiahol 17 km/h (Chopok).', 'Najsilnejší nameraný náraz vetra dosiahol 62 km/h (Chopok).'),
    image_url = '/suhrn/vietor.jpg'
where slug = 'suhrn-pocasia-2026-08-12';
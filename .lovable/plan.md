# Kontrola tlačidiel podľa krajín + oprava pásu máp

## Výsledok kontroly

Prešiel som všetky miesta, kde sa dá preklikať medzi mapami a stránkami:

- Prepínač máp na mapových stránkach: slovenské stránky používajú slovenské odkazy, české stránky české, rakúske rakúske.
- Pás máp pod hlavičkou: odkazy sa riadia podľa toho, v ktorej krajine používateľ práve je; na úvodnej obrazovke podľa zvolenej krajiny.
- Úvodná obrazovka: tlačidlá „Predpovede“ a „Hlásenia“ aj odkazy v krajinovej verzii vedú na správnu krajinu.
- Menu: sekcie Počasie SK, Počasie CZ a Počasie AT majú správne odkazy.

Žiadna zámena krajín sa nenašla.

## Jediná úprava

Pás máp pod hlavičkou má na mobile pripravených šesť stĺpcov, no tlačidiel je päť, takže vpravo ostáva prázdne miesto. Zmením rozloženie tak, aby sa päť tlačidiel rozdelilo rovnomerne na celú šírku.

## Technická poznámka

V `src/components/layout/MapBar.tsx` sa `grid-cols-6` zmení na počet zodpovedajúci počtu odkazov (`grid-cols-5`). Iné súbory sa nemenia.

# Obrázkové ilustrácie ku kvízovým otázkam

## Čo zmením
- Nahradím veľké ikonové plochy v detských kvízoch skutočnými obrázkovými ilustráciami bez textu.
- Každá zo 70 otázok dostane vlastnú scénu, ktorá priamo znázorní situáciu v otázke (napríklad dieťa odchádzajúce od osamelého stromu počas búrky).
- Všetky obrázky budú mať jednotný priateľský kreslený štýl pre deti 7–10 rokov; nebezpečné situácie zostanú poučné, nie strašidelné.
- Ilustrácie budú fungovať v kvíze jednej témy aj vo veľkom zmiešanom kvíze, na mobile aj počítači.

## Technické riešenie
- Vygenerujem 7 tematických ilustračných hárkov po 10 scénach a jednotlivé scény rozdelím na optimalizované obrázky.
- Obrázky uložím cez projektový asset systém a ku každej otázke priradím konkrétny obrázok a opis pre čítačku obrazovky.
- `KidsQuiz` zobrazí responzívny obrázok s pevným pomerom strán namiesto Lucide ikony; existujúce ikony z dát otázok odstránim.
- Zachovám súčasné otázky, odpovede, vysvetlenia aj vyhodnocovanie bez obsahových zmien.

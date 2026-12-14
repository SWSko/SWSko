/**
 * Nadmorská výška staníc SHMÚ (m) podľa výškového modelu terénu (Open-Meteo
 * elevation, 90 m DEM) – SHMÚ ju v otvorených dátach neuvádza. Pri staniciach
 * na vrcholoch je odchýlka aj 100 m, preto ich prepočet tlaku vynecháva.
 */
export const SHMU_STATION_ALT: Record<number, number> = {
  11800: 171, // Holíč
  11801: 204, // Kuchyňa
  11803: 203, // Trenčín
  11805: 229, // Senica
  11806: 351, // Myjava
  11810: 190, // Bratislava - Mlynská Dolina
  11812: 581, // Malý Javorník
  11813: 290, // Bratislava - Koliba
  11815: 151, // Pezinok - Grinava
  11816: 131, // Bratislava - Letisko
  11817: 122, // Kráľová pri Senci
  11818: 115, // Gabčíkovo
  11819: 175, // Jaslovské Bohunice
  11820: 112, // Žihárec
  11826: 163, // Piešťany
  11833: 533, // Modra - Piesok
  11835: 155, // Moravský Svätý Ján
  11838: 154, // Kamanová
  11839: 243, // Uhrovec
  11841: 310, // Dolný Hričov
  11849: 319, // Žikava
  11855: 134, // Nitra
  11856: 261, // Mochovce
  11857: 494, // Turzovka
  11858: 115, // Hurbanovo
  11862: 255, // Beluša
  11865: 360, // Žilina
  11866: 427, // Čadca
  11867: 260, // Prievidza
  11868: 783, // Oravská Lesná
  11869: 648, // Rabča
  11872: 498, // Ružomberok
  11874: 640, // Liptovský Hrádok
  11876: 961, // Podbanské
  11878: 573, // Liptovský Mikuláš
  11879: 767, // Kremnické Bane
  11880: 139, // Dudince
  11881: 139, // Želiezovce
  11883: 178, // Veľké Lovce
  11884: 123, // Mužla
  11890: 731, // Oravské Veselé
  11892: 521, // Oravský Podzámok
  11893: 428, // Žabokreky pri Martine
  11894: 969, // Donovaly
  11897: 509, // Turčianske Teplice
  11898: 427, // Banská Bystrica
  11900: 272, // Žiar nad Hronom
  11901: 564, // Banská Štiavnica
  11902: 353, // Bzovík
  11903: 313, // Sliač
  11904: 369, // Vígľaš
  11905: 194, // Dolné Plachtince
  11908: 619, // Liptovská Osada
  11910: 1023, // Lom nad Rimavicou
  11916: 1987, // Chopok
  11917: 490, // Brezno
  11918: 693, // Liesek
  11919: 794, // Oravice
  11926: 374, // Málinec
  11927: 215, // Boľkovce
  11930: 2474, // Lomnický Štít
  11931: 1766, // Skalnaté Pleso
  11933: 1331, // Štrbské Pleso
  11934: 696, // Poprad
  11935: 843, // Tatranská Lomnica
  11936: 1019, // Tatranská Javorina
  11938: 897, // Telgárt
  11941: 313, // Ratková
  11942: 212, // Rimavská Sobota
  11944: 316, // Rožňava
  11945: 474, // Švedlár
  11946: 611, // Štós
  11947: 217, // Moldava nad Bodvou
  11949: 383, // Spišské Vlachy
  11950: 569, // Podolínec
  11951: 474, // Červený Kláštor
  11952: 701, // Gánovce
  11953: 345, // Revúca
  11955: 308, // Prešov
  11957: 811, // Stará Lesná
  11958: 1241, // Kojšovská hoľa
  11959: 993, // Tatranská Polianka
  11961: 485, // Plaveč nad Popradom
  11962: 314, // Bardejov
  11963: 415, // Jakubovany
  11966: 139, // Čaklov
  11967: 587, // Zlatá Baňa
  11968: 230, // Košice
  11969: 248, // Košice - Podhradová
  11970: 524, // Silica
  11974: 411, // Roztoky
  11976: 216, // Tisinec
  11977: 355, // Medzilaborce - Borov
  11978: 104, // Trebišov
  11979: 99, // Somotor
  11982: 111, // Michalovce
  11984: 133, // Orechová
  11992: 379, // Osadné
  11993: 176, // Kamenica nad Cirochou
  11995: 106, // Vysoká nad Uhom
};

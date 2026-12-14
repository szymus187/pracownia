/* Pracownia: Web Worker Przymierzalni 3D. Szyje spódnicę (tkanina.js, Tkanina.uszyj) do spoczynku poza wątkiem strony,
   wysyła podgląd i postęp, na końcu kształt, mapy i pomiary. Protokół i API strony: tkanina.js, część 12 (Szwalnia),
   ARCHITEKTURA.md 4.22. */
'use strict';
importScripts('tkanina.js');
self.Tkanina.obslugaWorkera(self);

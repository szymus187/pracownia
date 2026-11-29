/* =====================================================================
   Pracownia: PNG z zapisaną rozdzielczością (chunk pHYs).
   Canvas.toBlob nie zapisuje DPI, a Procreate, Affinity i druk biorą wymiar w calach z pliku.
   Użycie:
     <script src="png-dpi.js"></script>
     PngDpi.pngZDpi(blob, 300).then(b => …)   → Promise<Blob image/png>
   Chunk pHYs wchodzi zaraz po IHDR, istniejący jest usuwany. Znikają też metadane (eXIf, tEXt, iTXt, zTXt, tIME):
   WebKit dopisuje eXIf do PNG z płótna, a PNG z Pracowni ma być bez EXIF i tekstów (prywatność). Reszta pliku bez zmian.
   Czy Procreate czyta pHYs przy imporcie, sprawdza się na iPadzie (plik testowy dpi-png-300.png).
   ===================================================================== */
(function (g) {
  'use strict';
  const CRC_T = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC_T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };

  const USUN = ['pHYs', 'eXIf', 'tEXt', 'iTXt', 'zTXt', 'tIME'];

  // bajty PNG → bajty PNG z pHYs (piksele na metr = dpi / 0,0254)
  function czesciZDpi(src, dpi) {
    const dv = new DataView(src.buffer, src.byteOffset, src.byteLength), ppu = Math.round(dpi / 0.0254);
    if (src.length < 33 || dv.getUint32(0) !== 0x89504E47) throw new Error('To nie jest PNG.');
    const chunk = new Uint8Array(21), cv = new DataView(chunk.buffer);
    cv.setUint32(0, 9); chunk.set([0x70, 0x48, 0x59, 0x73], 4);   // „pHYs”
    cv.setUint32(8, ppu); cv.setUint32(12, ppu); chunk[16] = 1;    // jednostka 1 = metr
    cv.setUint32(17, crc32(chunk.subarray(4, 17)));
    const czesci = [src.subarray(0, 33), chunk];
    let pos = 33;
    while (pos + 8 <= src.length) {
      const len = dv.getUint32(pos), typ = String.fromCharCode(src[pos + 4], src[pos + 5], src[pos + 6], src[pos + 7]);
      if (!USUN.includes(typ)) czesci.push(src.subarray(pos, pos + 12 + len));
      pos += 12 + len;
      if (typ === 'IEND') break;
    }
    return czesci;
  }

  async function pngZDpi(blob, dpi) {
    if (!blob) return blob;
    const buf = await blob.arrayBuffer();
    return new Blob(czesciZDpi(new Uint8Array(buf), dpi == null ? 300 : dpi), { type: 'image/png' });
  }

  g.PngDpi = { pngZDpi, _czesci: czesciZDpi };
})(typeof window !== 'undefined' ? window : globalThis);

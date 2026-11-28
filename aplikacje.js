// Skróty do aplikacji na iPadzie. Adresy odczytane z zainstalowanych aplikacji (28.11.2026);
// otwarcie Procreate sprawdzone na iPadzie: Safari pyta „Otworzyć w Procreate?”, potem aplikacja startuje.
// Użycie:
//   <div class="przyciski" data-aplikacje="procreate,designer,photo,canva"></div>
//   <script src="aplikacje.js"></script>
// albo z JS: Aplikacje.otworz("procreate"), Aplikacje.wyslij(blob, "sylwetka.png").
(function () {
  const LISTA = {
    procreate: { nazwa: "Procreate", url: "si.savage.procreate://" },
    designer: { nazwa: "Designer", url: "designer2link://" },
    photo: { nazwa: "Photo", url: "photo2link://" },
    canva: { nazwa: "Canva", url: "canvaeditor://" },
    goodnotes: { nazwa: "Goodnotes", url: "goodnotes://" },
    pinterest: { nazwa: "Pinterest", url: "pinterest://" },
    photoshop: { nazwa: "Photoshop", url: "adbps://" },
    pliki: { nazwa: "Pliki", url: "shareddocuments://" },
  };

  function otworz(id) {
    const a = LISTA[id];
    if (a) location.href = a.url;
  }

  // Wysyła plik przez arkusz udostępniania iOS: tam jest „Procreate”, „Designer 2”, „Zapisz w Plikach”.
  // Zwraca true, jeśli arkusz się otworzył; false, gdy przeglądarka nie umie udostępniać plików
  // (wtedy plik zostaje pobrany zwykłym sposobem).
  async function wyslij(blob, nazwaPliku) {
    const plik = new File([blob], nazwaPliku, { type: blob.type || "application/octet-stream" });
    if (navigator.canShare && navigator.canShare({ files: [plik] })) {
      try {
        await navigator.share({ files: [plik] });
        return true;
      } catch (e) {
        if (e && e.name === "AbortError") return true;
      }
    }
    const url = URL.createObjectURL(plik);
    const link = Object.assign(document.createElement("a"), { href: url, download: nazwaPliku });
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return false;
  }

  function wstawPrzyciski(el) {
    const ids = (el.dataset.aplikacje || "procreate,designer,photo,canva").split(",").map((s) => s.trim());
    el.innerHTML = "";
    for (const id of ids) {
      const a = LISTA[id];
      if (!a) continue;
      const link = document.createElement("a");
      link.className = "btn cichy";
      link.href = a.url;
      link.textContent = "Otwórz " + a.nazwa;
      el.appendChild(link);
    }
  }

  window.Aplikacje = { LISTA, otworz, wyslij };
  const start = () => document.querySelectorAll("[data-aplikacje]").forEach(wstawPrzyciski);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();

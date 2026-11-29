#!/usr/bin/env python3
"""Serwer testowy dla dev/test_dym.py: http.server, który podaje tylko pliki śledzone przez git.

  python dev/_serwer.py [--prefiks pracownia]

Pliki są pod /<prefiks>/ jak na stronie projektu GitHub Pages; wielkość liter musi się zgadzać.
Nieśledzony plik albo ścieżka spoza prefiksu = 404 (i linia „404 <ścieżka>” na stderr).
Po starcie wypisuje na stdout „PORT <n>” (port wybiera system) i działa do zakończenia procesu.
"""
import argparse
import os
import sys
import threading
import time
import urllib.parse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _wspolne import KORZEN, sledzone  # noqa: E402

TYPY = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
    '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
    '.woff2': 'font/woff2', '.woff': 'font/woff', '.pdf': 'application/pdf', '.zip': 'application/zip',
    '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8', '.wasm': 'application/wasm',
}


def straznik(pid):
    """Czeka na koniec procesu rodzica (także zabitego twardo) i zamyka serwer."""
    if os.name == 'nt':
        import ctypes
        k32 = ctypes.windll.kernel32
        k32.OpenProcess.restype = ctypes.c_void_p
        k32.OpenProcess.argtypes = (ctypes.c_uint32, ctypes.c_int, ctypes.c_uint32)
        k32.WaitForSingleObject.argtypes = (ctypes.c_void_p, ctypes.c_uint32)
        uchwyt = k32.OpenProcess(0x00100000, False, pid)   # SYNCHRONIZE
        if uchwyt:
            k32.WaitForSingleObject(uchwyt, 0xFFFFFFFF)
        os._exit(0)
    while os.getppid() == pid:
        time.sleep(1)
    os._exit(0)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--prefiks', default='pracownia')
    ap.add_argument('--rodzic', type=int, help='PID procesu testu: serwer kończy pracę, gdy ten proces zniknie')
    a = ap.parse_args()
    prefiks = '/' + a.prefiks.strip('/') + '/'
    dozwolone = set(sledzone())

    class Obsluga(SimpleHTTPRequestHandler):
        extensions_map = {**SimpleHTTPRequestHandler.extensions_map, **TYPY}

        def __init__(self, *args, **kw):
            super().__init__(*args, directory=KORZEN, **kw)

        def translate_path(self, path):
            sciezka = urllib.parse.unquote(urllib.parse.urlsplit(path).path)
            if not sciezka.startswith(prefiks):
                return os.path.join(KORZEN, '\0brak')
            wzgl = sciezka[len(prefiks):]
            if wzgl == '' or wzgl.endswith('/'):
                wzgl += 'index.html'
            if wzgl not in dozwolone:
                return os.path.join(KORZEN, '\0brak')
            return os.path.join(KORZEN, *wzgl.split('/'))

        def send_head(self):
            p = self.translate_path(self.path)
            if '\0' in p or not os.path.isfile(p):
                sys.stderr.write(f'404 {self.path}\n')
                sys.stderr.flush()
                self.send_error(404, 'File not found')
                return None
            return super().send_head()

        def end_headers(self):
            self.send_header('Cache-Control', 'no-store')
            super().end_headers()

        def log_message(self, fmt, *args):
            pass

    srv = ThreadingHTTPServer(('127.0.0.1', 0), Obsluga)
    srv.daemon_threads = True
    if a.rodzic:
        threading.Thread(target=straznik, args=(a.rodzic,), daemon=True).start()
    print(f'PORT {srv.server_address[1]}', flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        srv.server_close()


if __name__ == '__main__':
    main()

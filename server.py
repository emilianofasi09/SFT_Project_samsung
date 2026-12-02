#!/usr/bin/env python3
"""Server statico locale per SFT Operative Platform.

Serve i file della cartella e disattiva la cache del browser: quando un file
viene modificato, ricaricando la pagina si vede subito la nuova versione.

Uso:  python3 server.py            → http://127.0.0.1:5173
      python3 server.py 8080       → http://127.0.0.1:8080
"""

import http.server
import os
import socketserver
import sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 5173
os.chdir(os.path.dirname(os.path.abspath(__file__)))


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def log_message(self, *args):
        pass


socketserver.TCPServer.allow_reuse_address = True

with socketserver.TCPServer(("127.0.0.1", PORT), Handler) as httpd:
    print(f"SFT Operative Platform → http://127.0.0.1:{PORT}")
    httpd.serve_forever()

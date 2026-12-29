"""Local preview server that tells the browser never to cache files.

Run from the project root, then open http://127.0.0.1:8125/food.html:
    py -3 tools/preview_server.py [port]

Every reload fetches the newest HTML, CSS, JS and data files. The service
worker is switched off here so an installed copy cannot serve old files.
"""
import http.server
import os
import sys
from functools import partial

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def do_GET(self):
        if self.path.split("?", 1)[0].rstrip("/") == "/service-worker.js":
            self.send_error(404, "Service worker is off in local preview")
            return
        super().do_GET()

    def do_HEAD(self):
        if self.path.split("?", 1)[0].rstrip("/") == "/service-worker.js":
            self.send_error(404, "Service worker is off in local preview")
            return
        super().do_HEAD()


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8125
    handler = partial(Handler, directory=ROOT)
    server = http.server.ThreadingHTTPServer(("127.0.0.1", port), handler)
    print("preview server on http://127.0.0.1:%d (no cache, no service worker)" % port)
    server.serve_forever()


if __name__ == "__main__":
    main()

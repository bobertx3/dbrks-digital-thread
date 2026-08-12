"""
Static file server for STRATAFIX Line Intelligence.

The app is a self-contained Vite/React build (all data bundled at build time),
so serving it needs nothing more than the Python standard library. Databricks
Apps injects the port via DATABRICKS_APP_PORT and requires binding to 0.0.0.0.
Any path that is not a real file falls back to index.html (single-page app).
"""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

DIST = os.path.join(os.path.dirname(os.path.abspath(__file__)), "dist")


class SPAHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        target = self.translate_path(self.path)
        if not os.path.isfile(target):
            self.path = "/index.html"
        return super().do_GET()

    def log_message(self, fmt, *args):
        # Keep logs quiet but capture errors.
        if not str(args[1] if len(args) > 1 else "").startswith("2"):
            super().log_message(fmt, *args)


def main():
    port = int(os.environ.get("DATABRICKS_APP_PORT", "8000"))
    handler = partial(SPAHandler, directory=DIST)
    httpd = ThreadingHTTPServer(("0.0.0.0", port), handler)
    print(f"STRATAFIX Line Intelligence serving {DIST} on 0.0.0.0:{port}", flush=True)
    httpd.serve_forever()


if __name__ == "__main__":
    main()

# Local preview server that tells the browser never to cache, so a normal
# refresh always shows the latest files.   Usage: npm run serve
import http.server, functools

class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, must-revalidate')
        super().end_headers()

http.server.ThreadingHTTPServer(('0.0.0.0', 5173), NoCache).serve_forever()

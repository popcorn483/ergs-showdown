"""A small stand-in for the Firebase Realtime Database REST API, for tests of the short-request connection.

Supports GET / PUT / PATCH (including multi-path keys like "o/abc/me") / POST (push, returns {"name": id}) / DELETE on
"<path>.json", with CORS. Optional bad-network emulation:
  LATENCY_MS=300   extra delay on every request
  DROP=0.15        fraction of requests that fail with HTTP 503 (as a flaky school link would)
Usage: python3 fake_rtdb.py <port>   (or import and call serve(port))
"""
import json, os, random, sys, threading, time, string
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

TREE = {}
LOCK = threading.Lock()
STATS = {'requests': 0, 'dropped': 0, 'bytes_out': 0}


def _parts(path):
    return [p for p in path.strip('/').split('/') if p]


def _get(parts):
    node = TREE
    for p in parts:
        if not isinstance(node, dict) or p not in node:
            return None
        node = node[p]
    return node


def _set(parts, value):
    if not parts:
        TREE.clear()
        if isinstance(value, dict):
            TREE.update(value)
        return
    node = TREE
    for p in parts[:-1]:
        if not isinstance(node.get(p), dict):
            node[p] = {}
        node = node[p]
    if value is None:
        node.pop(parts[-1], None)
    else:
        node[parts[-1]] = value
    _prune(TREE)


def _prune(node):
    if isinstance(node, dict):
        for k in list(node.keys()):
            v = node[k]
            if isinstance(v, dict):
                _prune(v)
                if not v:
                    del node[k]
            elif v is None:
                del node[k]


PUSH_CHARS = '-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz'
_last = [0, 0]


def push_id():
    now = int(time.time() * 1000)
    if now <= _last[0]:
        _last[1] += 1
    else:
        _last[0], _last[1] = now, 0
    t = now
    chars = []
    for _ in range(8):
        chars.append(PUSH_CHARS[t % 64]); t //= 64
    return ''.join(reversed(chars)) + format(_last[1], '04d') + ''.join(random.choice(string.ascii_letters) for _ in range(8))


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _cors(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, PUT, PATCH, POST, DELETE, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')

    def do_OPTIONS(self):
        self.send_response(204); self._cors(); self.end_headers()

    def _handle(self, method):
        STATS['requests'] += 1
        lat = int(os.environ.get('LATENCY_MS', '0') or 0)
        if lat:
            time.sleep(lat / 1000.0)
        if random.random() < float(os.environ.get('DROP', '0') or 0):
            STATS['dropped'] += 1
            self.send_response(503); self._cors(); self.end_headers(); return
        path = self.path.split('?')[0]
        if not path.endswith('.json'):
            self.send_response(404); self._cors(); self.end_headers(); return
        parts = _parts(path[:-5])
        n = int(self.headers.get('Content-Length') or 0)
        body = json.loads(self.rfile.read(n) or b'null') if n else None
        with LOCK:
            if method == 'GET':
                out = _get(parts)
            elif method == 'PUT':
                _set(parts, body); out = body
            elif method == 'PATCH':
                for k, v in (body or {}).items():
                    _set(parts + _parts(k), v)
                out = body
            elif method == 'POST':
                pid = push_id(); _set(parts + [pid], body); out = {'name': pid}
            elif method == 'DELETE':
                _set(parts, None); out = None
            data = json.dumps(out).encode()
        STATS['bytes_out'] += len(data)
        self.send_response(200); self._cors()
        self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(data)))
        self.end_headers(); self.wfile.write(data)

    def do_GET(self): self._handle('GET')
    def do_PUT(self): self._handle('PUT')
    def do_PATCH(self): self._handle('PATCH')
    def do_POST(self): self._handle('POST')
    def do_DELETE(self): self._handle('DELETE')


class Srv(ThreadingHTTPServer):
    def handle_error(self, request, client_address):
        pass   # pages going away mid-request (broken pipe) are normal in tests


def serve(port):
    srv = Srv(('127.0.0.1', port), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


if __name__ == '__main__':
    serve(int(sys.argv[1]) if len(sys.argv) > 1 else 8299)
    while True:
        time.sleep(3600)

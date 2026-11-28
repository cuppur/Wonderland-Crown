"""One-click Windows launcher for the ordinary game."""
from __future__ import annotations

import argparse
import hashlib
import io
import re
import json
import os
import socket
import subprocess
import sys
import time
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]


def build_id(root):
    digest = hashlib.sha256(str(root.resolve()).encode())
    paths = [root / 'index.html', Path(__file__).resolve()]
    for directory in ('js', 'css', 'assets'):
        paths.extend(path for path in (root / directory).rglob('*') if path.is_file())
    for path in sorted(paths):
        digest.update(str(path.relative_to(root)).encode())
        digest.update(path.read_bytes())
    return digest.hexdigest()[:20]


def health(port):
    try:
        with urlopen(f'http://127.0.0.1:{port}/launch/api/health', timeout=.5) as response:
            return json.load(response)
    except (OSError, ValueError):
        return None


def serve(root, port):
    build = build_id(root)
    class Handler(SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            kwargs['directory'] = str(root)
            super().__init__(*args, **kwargs)

        def log_message(self, *_):
            pass

        def end_headers(self):
            self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate')
            self.send_header('Pragma', 'no-cache')
            self.send_header('X-QJWG-Build', build)
            super().end_headers()

        def send_head(self):
            if self.headers.get('Host') not in {f'127.0.0.1:{port}', f'localhost:{port}'}:
                self.send_error(421)
                return None
            path = unquote(urlsplit(self.path).path)
            if path not in {'/', '/index.html', '/favicon.ico'} and not path.startswith(('/js/', '/css/', '/assets/')):
                self.send_error(404)
                return None
            if any(part.startswith('.') for part in path.split('/')[1:]) or not (root / path.lstrip('/')).resolve().is_relative_to(root):
                self.send_error(404)
                return None
            if path in {'/', '/index.html'}:
                html = (root / 'index.html').read_text(encoding='utf-8')
                # CSS and scripts need fresh URLs too: their old cache entries
                # can survive a fresh navigation of the entry document.
                html = re.sub(r'((?:src|href)=["\'])(\./(?:js|css)/[^"\'?]+)(?:\?[^"\']*)?(["\'])',
                              lambda m:m[1]+m[2]+'?launch='+build+m[3], html)
                payload = html.encode('utf-8')
                self.send_response(200)
                self.send_header('Content-Type', 'text/html; charset=utf-8')
                self.send_header('Content-Length', str(len(payload)))
                self.end_headers()
                return io.BytesIO(payload)
            return super().send_head()

        def do_GET(self):
            if self.headers.get('Host') not in {f'127.0.0.1:{port}', f'localhost:{port}'}:
                self.send_error(421)
                return
            if self.path == '/launch/api/health':
                payload = json.dumps({'build': build, 'pid': os.getpid(), 'root': str(root.resolve())}).encode()
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.send_header('Cache-Control', 'no-store')
                self.send_header('Content-Length', str(len(payload)))
                self.end_headers()
                self.wfile.write(payload)
                return
            super().do_GET()
    server = ThreadingHTTPServer(('127.0.0.1', port), Handler)
    server.serve_forever()


def launch(open_browser=True):
    root = ROOT
    build = build_id(root)
    first = 8765
    for port in range(first, first + 10):
        info = health(port)
        if info and info.get('build') == build and info.get('root') == str(root):
            break
        try:
            with socket.socket() as probe:
                probe.bind(('127.0.0.1', port))
        except OSError:
            continue
        logdir = Path(os.environ.get('LOCALAPPDATA', Path.home() / 'AppData/Local')) / 'WonderlandCrown'
        logdir.mkdir(parents=True, exist_ok=True)
        with (logdir / 'server.log').open('wb') as logfile:
            process = subprocess.Popen([sys.executable, str(root / 'tools/launch_game.py'), '--serve', '--port', str(port)], cwd=root, stdout=logfile, stderr=logfile, creationflags=subprocess.CREATE_NO_WINDOW if os.name == 'nt' else 0)
        for _ in range(50):
            info = health(port)
            if info and info.get('build') == build:
                break
            if process.poll() is not None:
                raise RuntimeError('Game server did not start; see the local server log')
            time.sleep(.1)
        else:
            raise RuntimeError('Game server start timed out')
        break
    else:
        raise RuntimeError('No available local game port')
    url = f'http://127.0.0.1:{port}/index.html?launch={build}'
    if open_browser:
        webbrowser.open(url)
    print(url)
    return url


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--serve', action='store_true')
    parser.add_argument('--port', type=int, default=8765)
    parser.add_argument('--no-open', action='store_true')
    args = parser.parse_args()
    if args.serve:
        serve(ROOT, args.port)
    else:
        try:
            launch(not args.no_open)
        except (OSError, RuntimeError) as error:
            print(f'Could not launch the game: {error}', file=sys.stderr)
            sys.exit(1)

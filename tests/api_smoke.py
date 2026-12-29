"""Run against a freshly built backend, using a controlled local Piston substitute."""
import json
import os
from pathlib import Path
import socket
import subprocess
import tempfile
import threading
import time
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.error import HTTPError
from urllib.request import Request, urlopen


class Runner(BaseHTTPRequestHandler):
    def read_request_body(self):
        if self.headers.get("Transfer-Encoding", "").lower() == "chunked":
            chunks = []
            while True:
                size = int(self.rfile.readline().split(b";", 1)[0].strip(), 16)
                if size == 0:
                    # Consume optional HTTP trailers.
                    while self.rfile.readline() not in (b"\r\n", b""):
                        pass
                    return b"".join(chunks)
                chunks.append(self.rfile.read(size))
                if self.rfile.read(2) != b"\r\n":
                    raise ValueError("Malformed chunked request")
        return self.rfile.read(int(self.headers["Content-Length"]))

    def do_POST(self):
        payload = json.loads(self.read_request_body())
        assert self.path == "/api/v2/execute"
        assert payload["language"] in ("python", "csharp.net")
        assert payload["run_timeout"] == 5000
        assert payload["run_memory_limit"] == 268435456
        if payload["files"][0]["content"].startswith("import base64, sqlite3, json"):
            # This is the trusted generated wrapper, invoked with test-only SQL.
            source = payload["files"][0]["content"]
            executed = subprocess.run(["python3", "-c", source], capture_output=True, text=True, timeout=5)
            result = {"run": {"code": executed.returncode, "output": executed.stdout + executed.stderr}}
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps(result).encode())
            return
        result = {"run": {"code": 0, "signal": None, "output": "Hello\n"}}
        if payload["files"][0]["content"] == "fail":
            result = {"compile": {"code": 1, "output": "Syntax error"}}
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps(result).encode())

    def log_message(self, *args):
        pass


class ApiSmoke(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.runner = ThreadingHTTPServer(("127.0.0.1", 0), Runner)
        threading.Thread(target=cls.runner.serve_forever, daemon=True).start()
        with socket.socket() as reservation:
            reservation.bind(("127.0.0.1", 0))
            cls.port = reservation.getsockname()[1]
        backend = Path(__file__).resolve().parents[1] / "backend"
        cls.log = tempfile.TemporaryFile(mode="w+b")
        cls.addClassCleanup(cls.log.close)
        cls.process = subprocess.Popen(
            ["dotnet", os.environ.get("BACKEND_DLL", str(backend / "bin/Debug/net10.0/backend.dll"))],
            cwd=backend,
            env={**os.environ, "ASPNETCORE_URLS": f"http://127.0.0.1:{cls.port}",
                 "ASPNETCORE_ENVIRONMENT": "Development",
                 "DOTNET_HOSTBUILDER__RELOADCONFIGONCHANGE": "false",
                 "DOTNET_USE_POLLING_FILE_WATCHER": "1",
                 "Piston__Url": f"http://127.0.0.1:{cls.runner.server_port}"},
            stdout=cls.log, stderr=subprocess.STDOUT,
        )
        cls.addClassCleanup(cls.runner.server_close)
        cls.addClassCleanup(cls.runner.shutdown)
        cls.addClassCleanup(cls.stop_backend)
        for _ in range(300):
            try:
                if cls.request("/health")[0] == 200:
                    return
            except OSError:
                if cls.process.poll() is not None:
                    break
                time.sleep(.2)
        cls.log.seek(0)
        raise RuntimeError("Backend did not start: " + cls.log.read().decode(errors="replace"))

    @classmethod
    def stop_backend(cls):
        cls.process.terminate()
        cls.process.wait(timeout=10)

    @classmethod
    def request(cls, path, data=None):
        request = Request(f"http://127.0.0.1:{cls.port}{path}",
                          data=json.dumps(data).encode() if data is not None else None,
                          headers={"Content-Type": "application/json"})
        try:
            response = urlopen(request, timeout=5)
        except HTTPError as error:
            response = error
        with response:
            body = response.read()
            return response.status, json.loads(body) if response.headers.get("Content-Type", "").startswith("application/json") else body

    def test_python(self):
        status, data = self.request("/api/v1/execute/python", {"code": "print('Hello')"})
        self.assertEqual(status, 200)
        self.assertEqual(data["logs"], ["Hello"])
        self.assertTrue(data["success"])

    def test_csharp(self):
        status, data = self.request("/api/v1/execute/csharp", {"code": "using System; Console.WriteLine(1);"})
        self.assertEqual(status, 200)
        self.assertTrue(data["success"])

    def test_invalid_requests(self):
        for language, code, expected in [("ruby", "puts 1", 400), ("python", "", 400),
                                          ("python", None, 400), ("python", "x" * 20001, 413)]:
            with self.subTest(language=language, expected=expected):
                self.assertEqual(self.request(f"/api/v1/execute/{language}", {"code": code})[0], expected)

    def test_sql(self):
        status, data = self.request("/api/v1/execute/sql", {"code": "SELECT name FROM products WHERE price < 20 ORDER BY name;"})
        self.assertEqual(status, 200)
        self.assertTrue(data["success"])
        self.assertEqual(data["logs"], ['["name"]', '["Notebook"]', '["Pen"]'])

    def test_sql_attach_is_denied(self):
        status, data = self.request("/api/v1/execute/sql", {"code": "ATTACH DATABASE '/tmp/devforge-test-forbidden.db' AS other;"})
        self.assertEqual(status, 200)
        self.assertFalse(data["success"])

    def test_compile_error(self):
        status, data = self.request("/api/v1/execute/csharp", {"code": "fail"})
        self.assertEqual(status, 200)
        self.assertFalse(data["success"])
        self.assertIn("Syntax error", data["error"])

    @unittest.skipUnless(os.environ.get("FRONTEND_DIR"), "Production frontend build not provided")
    def test_frontend_gateway(self):
        standalone = Path(os.environ["FRONTEND_DIR"]).resolve() / ".next/standalone"
        with socket.socket() as reservation:
            reservation.bind(("127.0.0.1", 0))
            port = reservation.getsockname()[1]
        with tempfile.TemporaryFile(mode="w+b") as log:
            process = subprocess.Popen(
                ["node", "server.js"], cwd=standalone,
                env={**os.environ, "HOSTNAME": "127.0.0.1", "PORT": str(port),
                     "BACKEND_URL": f"http://127.0.0.1:{self.port}", "TUTOR_ENABLED": "false"},
                stdout=log, stderr=subprocess.STDOUT,
            )
            try:
                def request(path, data=None):
                    req = Request(f"http://127.0.0.1:{port}{path}",
                                  data=json.dumps(data).encode() if data is not None else None,
                                  headers={"Content-Type": "application/json"})
                    try:
                        response = urlopen(req, timeout=5)
                    except HTTPError as error:
                        response = error
                    with response:
                        return response.status, response.read()

                for _ in range(100):
                    try:
                        if request("/")[0] == 200:
                            break
                    except OSError:
                        if process.poll() is not None:
                            break
                        time.sleep(.1)
                else:
                    self.fail("Frontend did not start")
                status, body = request("/api/execute", {"language": "sql", "code": "SELECT name FROM products ORDER BY id;"})
                self.assertEqual(status, 200, body)
                self.assertEqual(json.loads(body)["logs"], ['["name"]', '["Notebook"]', '["Pen"]', '["Backpack"]'])
                self.assertEqual(request("/api/execute", {"language": "unsupported", "code": "x"})[0], 400)
                self.assertEqual(request("/api/tutor", {"question": "What is a variable?"})[0], 503)
            finally:
                process.terminate()
                process.wait(timeout=10)

    def test_openapi(self):
        self.assertEqual(self.request("/openapi/v1.json")[0], 200)


if __name__ == "__main__":
    unittest.main()

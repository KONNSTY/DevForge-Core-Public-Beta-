"""Run only against a disposable Piston worker and the actual .NET gateway."""
import json
import os
import unittest
from urllib.request import Request, urlopen
from urllib.error import HTTPError

BASE = os.environ.get("BACKEND_TEST_URL", "http://127.0.0.1:5000").rstrip("/")


def execute(language, code):
    request = Request(f"{BASE}/api/v1/execute/{language}",
                      data=json.dumps({"code": code}).encode(),
                      headers={"Content-Type": "application/json"})
    try:
        with urlopen(request, timeout=35) as response:
            return response.status, json.load(response)
    except HTTPError as error:
        return error.code, json.load(error)


class PistonLive(unittest.TestCase):
    def assert_output(self, language, code, expected):
        status, body = execute(language, code)
        self.assertEqual(status, 200, body)
        self.assertTrue(body["success"], body)
        self.assertEqual(body["logs"], expected, body)

    def test_python(self):
        self.assert_output("python", "print(6 * 7)", ["42"])

    def test_csharp(self):
        self.assert_output("csharp", "using System; Console.WriteLine(42);", ["42"])

    def test_sql(self):
        self.assert_output("sql", "SELECT name FROM products WHERE price < 20 ORDER BY name;",
                           ['["name"]', '["Notebook"]', '["Pen"]'])

    def test_sql_denies_attach(self):
        status, result = execute("sql", "ATTACH DATABASE ':memory:' AS other;")
        self.assertEqual(status, 200)
        self.assertFalse(result["success"])

    def test_timeout(self):
        status, result = execute("python", "while True: pass")
        self.assertIn(status, (200, 503))
        self.assertFalse(result["success"])

    def test_files_are_fresh(self):
        self.assert_output("python", "open('devforge-ci-marker','w').write('test')\nprint('created')", ["created"])
        self.assert_output("python", "from pathlib import Path\nprint(Path('devforge-ci-marker').exists())", ["False"])

    def test_network_disabled(self):
        # No external traffic: inspect whether a network socket can be created.
        self.assert_output("python", "import socket\ntry:\n s=socket.socket(socket.AF_INET, socket.SOCK_STREAM)\n s.settimeout(1)\n s.connect(('198.51.100.1', 80))\n print('connected')\nexcept OSError:\n print('blocked')", ["blocked"])


if __name__ == "__main__":
    unittest.main()

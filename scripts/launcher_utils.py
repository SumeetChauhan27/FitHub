from __future__ import annotations

import socket
import sys
import time
import urllib.request
import webbrowser


def find_free_port(start_port: int = 8000, max_offset: int = 20) -> int:
    for port in range(start_port, start_port + max_offset + 1):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            sock.settimeout(0.25)
            if sock.connect_ex(("127.0.0.1", port)) != 0:
                return port
    return start_port


def open_when_ready(port: int) -> None:
    url = f"http://127.0.0.1:{port}"
    health_url = f"{url}/api/v1/health"
    for _ in range(40):
        try:
            with urllib.request.urlopen(health_url, timeout=1.0) as resp:
                if resp.status == 200:
                    webbrowser.open(url)
                    return
        except Exception:
            time.sleep(0.3)


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "port"
    base = int(sys.argv[2]) if len(sys.argv) > 2 else 8000
    if cmd == "port":
        print(find_free_port(base))
    elif cmd == "open":
        open_when_ready(base)

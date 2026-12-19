#!/usr/bin/env python3
"""Dashboard internal: server lokal untuk satu perangkat, tanpa pustaka tambahan."""
import argparse
import json
import os
import re
import threading
from datetime import date
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import NamedTemporaryFile

ROOT = Path(__file__).resolve().parent
LIMIT = 4 * 1024 * 1024
GROUPS = ("findings", "inspections", "incidents", "permits")
JOB_LENGTHS = {'Kebocoran pipa': 7, 'Penggalian dan pemasangan pipa': 6, 'Sambungan pelanggan dan meter': 6, 'Valve, hydrant, dan flushing': 6, 'Pompa, panel, dan genset': 6, 'Reservoir, bak, dan ruang terbatas': 6}
VALID_CHECKS = {"APD", "Akses", "APAR", "Kerapian"}
STATES = {"findings": {"open", "done"}, "incidents": {"open", "done"},
          "permits": {"diajukan", "ditinjau", "ditutup"}}
LOCK = threading.Lock()

def date_valid(value):
    try:
        return isinstance(value, str) and bool(re.fullmatch(r"\d{4}-\d{2}-\d{2}", value)) and date.fromisoformat(value).year >= 1900
    except ValueError:
        return False

def valid(state):
    if not isinstance(state, dict) or set(state) - {"jobs"} != set(GROUPS):
        return False
    if "jobs" in state and not valid_jobs(state["jobs"]):
        return False
    for group in GROUPS:
        rows = state[group]
        if not isinstance(rows, list) or len(rows) > 5000:
            return False
        expected = {
            "findings": {"id","title","area","pic","priority","due","status"},
            "inspections": {"area","date","checked"},
            "incidents": {"id","title","area","pic","date","kind","status"},
            "permits": {"id","title","area","pic","start","end","status"}
        }[group]
        seen = set()
        dates = {"findings": ("due",), "inspections": ("date",),
                 "incidents": ("date",), "permits": ("start", "end")}[group]
        for row in rows:
            if not isinstance(row, dict) or set(row) != expected:
                return False
            for key in expected - {"checked"}:
                value = row[key]
                if not isinstance(value, str) or not value.strip() or len(value) > 200 or any(ord(c) < 32 for c in value):
                    return False
            if any(not date_valid(row[k]) for k in dates):
                return False
            if group in STATES and row["status"] not in STATES[group]:
                return False
            if "id" in row:
                if row["id"] in seen:
                    return False
                seen.add(row["id"])
            if group == "findings" and row["priority"] not in {"Rendah", "Sedang", "Tinggi"}:
                return False
            if group == "incidents" and row["kind"] not in {"Insiden", "Nyaris celaka"}:
                return False
            if group == "permits" and row["end"] < row["start"]:
                return False
            if group == "inspections":
                checks = row["checked"]
                if not isinstance(checks, list) or len(checks) > 4 or any(not isinstance(v, str) or v not in VALID_CHECKS for v in checks) or len(set(checks)) != len(checks):
                    return False
    return True

def valid_jobs(rows):
    keys = {"id","kind","ticket","area","date","pic","risk","permit","notes","checks","status"}
    if not isinstance(rows, list) or len(rows)>2000:
        return False
    seen, tickets = set(), set()
    for j in rows:
        if not isinstance(j,dict) or set(j)!=keys:
            return False
        for k in keys-{"checks"}:
            v=j[k]
            if not isinstance(v,str) or len(v)>200 or any(ord(c)<32 for c in v) or (k not in {"permit","notes"} and not v.strip()):
                return False
        ticket=j["ticket"].strip().casefold()
        if j["id"] in seen or ticket in tickets:
            return False
        seen.add(j["id"])
        tickets.add(ticket)
        if not date_valid(j["date"]) or j["risk"] not in {"Belum dinilai","Rendah","Sedang","Tinggi"} or j["status"] not in {"open","review","done"}:
            return False
        checks=j["checks"]
        if j["kind"] not in JOB_LENGTHS or not isinstance(checks,list) or len(checks)!=JOB_LENGTHS[j["kind"]] or any(not isinstance(c,str) or c not in {"belum","sesuai","tindak","na"} for c in checks):
            return False
        if j["status"]=="open" and (j["risk"]=="Tinggi" or "tindak" in checks):
            return False
        if j["status"]=="done" and (j["risk"]=="Belum dinilai" or "belum" in checks or "tindak" in checks or "sesuai" not in checks or not j["notes"].strip()):
            return False
    return True

def read_store(path):
    if not path.exists():
        return {"revision":0,"state":None}
    stored = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(stored, dict) or type(stored.get("revision")) is not int or not valid(stored.get("state")):
        raise ValueError("File data tidak valid.")
    return stored

def write_store(path, content):
    tempname = None
    try:
        with NamedTemporaryFile("w", encoding="utf-8", dir=path.parent, delete=False) as temp:
            tempname = temp.name
            json.dump(content, temp, ensure_ascii=False, separators=(",", ":"))
            temp.flush()
            os.fsync(temp.fileno())
        os.replace(tempname, path)
    finally:
        if tempname and os.path.exists(tempname):
            os.unlink(tempname)

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def send_data(self, code, content, mime):
        self.send_response(code)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy", "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
        self.end_headers()
        self.wfile.write(content)

    def reply(self, code, data):
        self.send_data(code, json.dumps(data, ensure_ascii=False).encode(), "application/json; charset=utf-8")

    def allowed(self):
        return self.headers.get("Host") == self.server.local_host

    def do_GET(self):
        if not self.allowed():
            return self.reply(403, {"error":"Gunakan alamat 127.0.0.1 yang tampil di terminal."})
        if self.path == "/":
            return self.send_data(200, self.server.index_page, "text/html; charset=utf-8")
        assets = {"/ui.css": "text/css; charset=utf-8",
                  "/ui.js": "text/javascript; charset=utf-8",
                  "/logo-pdam.png": "image/png"}
        if self.path in assets:
            try:
                return self.send_data(200, (ROOT/self.path[1:]).read_bytes(), assets[self.path])
            except OSError:
                return self.reply(404, {"error": "Aset tidak ditemukan."})
        if self.path == "/api/state":
            try:
                with LOCK:
                    content = read_store(self.server.datafile)
                return self.reply(200, content)
            except (OSError, ValueError):
                return self.reply(500, {"error":"File data lokal tidak bisa dibaca. Data tidak ditimpa."})
        return self.reply(404, {"error":"Halaman tidak ditemukan."})

    def do_PUT(self):
        if not self.allowed() or self.headers.get("Origin") != "http://" + self.server.local_host:
            return self.reply(403, {"error":"Permintaan bukan dari dashboard lokal."})
        if self.path != "/api/state":
            return self.reply(404, {"error":"Halaman tidak ditemukan."})
        if self.headers.get_content_type() != "application/json":
            return self.reply(415, {"error":"Format permintaan tidak didukung."})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= LIMIT:
                return self.reply(413, {"error":"Cadangan terlalu besar atau kosong."})
            payload = json.loads(self.rfile.read(length).decode("utf-8"))
            if not isinstance(payload, dict) or type(payload.get("revision")) is not int or not valid(payload.get("state")):
                return self.reply(422, {"error":"Data HSE tidak valid."})
        except (ValueError, UnicodeError):
            return self.reply(400, {"error":"JSON tidak bisa dibaca."})
        try:
            with LOCK:
                current = read_store(self.server.datafile)
                if payload["revision"] != current["revision"]:
                    return self.reply(409, {"error":"Data sudah berubah di tab lain. Muat ulang sebelum menyimpan."})
                new = {"revision":current["revision"]+1, "state":payload["state"]}
                write_store(self.server.datafile, new)
            self.reply(200, {"revision":new["revision"]})
        except (OSError, ValueError):
            self.reply(500, {"error":"Penyimpanan gagal. Data yang tersimpan tidak ditimpa."})

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--data-dir", type=Path, default=Path.home()/".hse-internal")
    args = parser.parse_args()
    if not 1024 <= args.port <= 65535:
        parser.error("Port harus 1024–65535.")
    where = args.data_dir.expanduser().resolve()
    where.mkdir(mode=0o700, parents=True, exist_ok=True)
    with ThreadingHTTPServer(("127.0.0.1", args.port), Handler) as server:
        server.local_host = f"127.0.0.1:{args.port}"
        server.index_page = (ROOT/"index.html").read_bytes()
        server.datafile = where/"data.json"
        print(f"Dashboard HSE: http://{server.local_host}/\nData lokal: {where}\nTekan Ctrl+C untuk berhenti.", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass

if __name__ == "__main__":
    main()

'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { createHash, timingSafeEqual, randomUUID } = require('node:crypto');

const password = process.env.HSE_PASSWORD;
const username = process.env.HSE_USER || 'admin';
if (!password || password.length < 16) {
  console.error('Tetapkan HSE_PASSWORD dengan minimal 16 karakter.');
  process.exit(1);
}

const docs = path.join(__dirname, 'docs');
const data = path.resolve(process.env.HSE_DATA_DIR || path.join(__dirname, '.hse-internal'));
const stateFile = path.join(data, 'state.json');
const uploads = path.join(data, 'uploads');
fs.mkdirSync(uploads, { recursive: true, mode: 0o700 });
const assets = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/index.html': ['index.html', 'text/html; charset=utf-8'],
  '/logo-pdam.png': ['logo-pdam.png', 'image/png'],
};
for (const name of ['login', 'ui']) assets['/' + name + '.js'] = [name + '.js', 'text/javascript; charset=utf-8'];
for (const name of ['login', 'ui', 'grand']) assets['/' + name + '.css'] = [name + '.css', 'text/css; charset=utf-8'];

const groups = {
  findings: ['id', 'title', 'area', 'pic', 'priority', 'due', 'status'],
  inspections: ['area', 'date', 'checked'],
  incidents: ['id', 'title', 'area', 'pic', 'kind', 'date', 'status'],
  permits: ['id', 'title', 'area', 'pic', 'start', 'end', 'status'],
  jobs: ['id', 'kind', 'ticket', 'area', 'pic', 'date', 'risk', 'permit', 'notes', 'checks', 'status'],
};
const emptyState = Object.fromEntries(Object.keys(groups).map(key => [key, []]));
const digest = value => createHash('sha256').update(value).digest();
const expected = digest(username + ':' + password);
const fileLimit = 10 * 1024 * 1024;
const bodyLimit = 48 * 1024 * 1024;
const isImage = type => ['image/jpeg', 'image/png', 'image/webp'].includes(type);
const uuid = /^[a-f0-9-]{36}$/;
const extensions = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };

function fail(status, message) { throw Object.assign(new Error(message), { status }); }
function json(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(value));
}
function readState() {
  if (!fs.existsSync(stateFile)) return { revision: 0, state: emptyState };
  return JSON.parse(fs.readFileSync(stateFile, 'utf8'));
}
async function readBody(req) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) fail(415, 'Format permintaan tidak valid.');
  if (Number(req.headers['content-length']) > bodyLimit) fail(413, 'Ukuran permintaan terlalu besar.');
  const chunks = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > bodyLimit) {
      req.resume();
      fail(413, 'Ukuran permintaan terlalu besar.');
    }
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { fail(400, 'JSON tidak valid.'); }
}

function matchesType(bytes, type) {
  if (type === 'image/jpeg') return bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255]));
  if (type === 'image/png') return bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
  if (type === 'image/webp') return bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  return type === 'application/pdf' && bytes.toString('ascii', 0, 5) === '%PDF-';
}

function validateState(input, known, pending) {
  const result = {};
  for (const [group, fields] of Object.entries(groups)) {
    const rows = input?.[group];
    if (!Array.isArray(rows) || rows.length > 10000) fail(400, 'Daftar catatan tidak valid.');
    result[group] = rows.map(row => {
      const record = {};
      for (const key of [...fields, ...(['incidents', 'inspections', 'permits'].includes(group) && row?.description !== undefined ? ['description'] : [])]) {
        const value = row?.[key];
        if (key === 'checks' || key === 'checked') {
          if (!Array.isArray(value) || value.length > 100 || value.some(item => typeof item !== 'string' || item.length > 80)) fail(400, 'Checklist tidak valid.');
        } else if (typeof value !== 'string' || value.length > 2000) fail(400, 'Isi catatan tidak valid.');
        if (['date', 'due', 'start', 'end'].includes(key) && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value)))) fail(400, 'Tanggal tidak valid.');
        record[key] = value;
      }
      if (row.attachments !== undefined) {
        if (!['incidents', 'inspections', 'permits'].includes(group) || !Array.isArray(row.attachments) || row.attachments.length > 3) fail(400, 'Lampiran tidak valid.');
        record.attachments = row.attachments.map(file => {
          if (typeof file?.id === 'string' && known.has(file.id)) return known.get(file.id);
          if (!file || !(isImage(file.type) || (group === 'permits' && file.type === 'application/pdf')) ||
              typeof file.name !== 'string' || !file.name || file.name.length > 180 ||
              typeof file.content !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(file.content)) fail(400, 'Format lampiran tidak didukung.');
          const bytes = Buffer.from(file.content, 'base64');
          if (bytes.length > fileLimit) fail(413, 'Maksimal 10 MB per lampiran.');
          if (!matchesType(bytes, file.type)) fail(400, 'Isi lampiran tidak sesuai dengan format file.');
          const metadata = { id: randomUUID(), name: file.name, type: file.type, size: bytes.length };
          pending.push({ metadata, bytes });
          return metadata;
        });
      }
      return record;
    });
  }
  return result;
}
function attachments(state) {
  return new Map(['incidents', 'inspections', 'permits'].flatMap(group =>
    state[group].flatMap(row => (row.attachments || []).map(file => [file.id, file]))));
}
function save(input) {
  const current = readState();
  if (input?.revision !== current.revision) fail(409, 'Data sudah berubah. Muat ulang halaman sebelum menyimpan.');
  const pending = [];
  const next = { revision: current.revision + 1, state: validateState(input.state, attachments(current.state), pending) };
  const temp = stateFile + '.' + randomUUID();
  const created = [];
  try {
    for (const { metadata, bytes } of pending) {
      const target = path.join(uploads, metadata.id);
      fs.writeFileSync(target, bytes, { flag: 'wx', mode: 0o600 });
      created.push(target);
    }
    fs.writeFileSync(temp, JSON.stringify(next), { flag: 'wx', mode: 0o600 });
    fs.renameSync(temp, stateFile);
  } catch (error) {
    for (const file of [temp, ...created]) {
      try { fs.rmSync(file, { force: true }); } catch {}
    }
    throw error;
  }
  return next;
}

http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  try {
    const auth = /^Basic ([A-Za-z0-9+/=]+)$/i.exec(req.headers.authorization || '');
    if (!auth || !timingSafeEqual(digest(Buffer.from(auth[1], 'base64')), expected)) {
      res.setHeader('WWW-Authenticate', 'Basic realm="HSE", charset="UTF-8"');
      return json(res, 401, { error: 'Akses diperlukan.' });
    }
    const pathname = req.url.split('?')[0];
    if (pathname === '/api/state') {
      if (req.method === 'GET') return json(res, 200, readState());
      if (req.method === 'PUT') {
        if (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin') fail(403, 'Asal permintaan tidak diizinkan.');
        return json(res, 200, save(await readBody(req)));
      }
      fail(405, 'Metode tidak diizinkan.');
    }
    if (req.method !== 'GET') fail(405, 'Metode tidak diizinkan.');
    if (pathname.startsWith('/api/attachments/')) {
      const id = pathname.slice('/api/attachments/'.length);
      const file = uuid.test(id) && attachments(readState().state).get(id);
      if (!file) fail(404, 'Lampiran tidak ditemukan.');
      const bytes = fs.readFileSync(path.join(uploads, id));
      if (file.type === 'application/pdf' || req.url.endsWith('?download=1')) {
        res.setHeader('Content-Disposition', 'attachment; filename="lampiran.' + extensions[file.type] + '"');
      }
      res.writeHead(200, { 'Content-Type': file.type, 'Content-Length': bytes.length });
      return res.end(bytes);
    }
    if (!Object.hasOwn(assets, pathname)) fail(404, 'Halaman tidak ditemukan.');
    const [name, type] = assets[pathname];
    let content = fs.readFileSync(path.join(docs, name));
    if (name === 'index.html') content = content.toString('utf8').replace('<body>', '<body data-backend="true">');
    res.writeHead(200, { 'Content-Type': type });
    res.end(content);
  } catch (error) {
    if (!error.status) console.error(error);
    json(res, error.status || 500, { error: error.status ? error.message : 'Terjadi kesalahan pada server.' });
  }
}).listen(Number(process.env.PORT || 8080), process.env.HSE_HOST || '127.0.0.1', function () {
  console.log('HSE berjalan pada port ' + this.address().port);
});

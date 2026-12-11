import http from 'node:http';
import path from 'node:path';

const port = Number(process.env.PORT || 8101);
const mockId = process.env.MOCK_ID || 'mock-ai';
const apiKey = process.env.AI_API_KEY || 'hw-mock-key';
const delayMs = Math.max(0, Number.parseInt(process.env.MOCK_DELAY_MS || '200', 10) || 0);

function imageSize(buf) {
  if (buf.length >= 24 && buf.toString('hex', 0, 8) === '89504e470d0a1a0a') {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf.length >= 10 && (buf.toString('ascii', 0, 6) === 'GIF87a' || buf.toString('ascii', 0, 6) === 'GIF89a')) {
    return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
  }
  if (buf.length >= 30 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    const kind = buf.toString('ascii', 12, 16);
    if (kind === 'VP8X') return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
    if (kind === 'VP8 ' && buf.length >= 30) return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
    if (kind === 'VP8L' && buf.length >= 25) {
      const bits = buf.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
  }
  // JPEG dimensions are stored in a Start Of Frame segment.
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 4 < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      while (buf[i] === 0xff) i++;
      const marker = buf[i++];
      if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (i + 2 > buf.length) break;
      const len = buf.readUInt16BE(i);
      if (len < 2 || i + len > buf.length) break;
      if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker) && len >= 7) {
        return { width: buf.readUInt16BE(i + 5), height: buf.readUInt16BE(i + 3) };
      }
      i += len;
    }
  }
  return null;
}

function parseFile(body, contentType) {
  const boundaryMatch = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || '');
  if (!boundaryMatch) return null;
  const boundary = Buffer.from(`--${boundaryMatch[1] || boundaryMatch[2]}`);
  let cursor = 0;
  while (true) {
    const start = body.indexOf(boundary, cursor);
    if (start < 0) return null;
    let headerStart = start + boundary.length;
    if (body.subarray(headerStart, headerStart + 2).toString() === '--') return null;
    if (body.subarray(headerStart, headerStart + 2).toString() === '\r\n') headerStart += 2;
    const split = body.indexOf(Buffer.from('\r\n\r\n'), headerStart);
    if (split < 0) return null;
    const headers = body.toString('latin1', headerStart, split);
    const next = body.indexOf(boundary, split + 4);
    if (next < 0) return null;
    let end = next;
    if (body.subarray(end - 2, end).toString() === '\r\n') end -= 2;
    const disposition = /content-disposition:\s*form-data;([^\r\n]+)/i.exec(headers)?.[1] || '';
    if (/\bname="file"/i.test(disposition)) {
      const filename = /\bfilename="([^"]*)"/i.exec(disposition)?.[1] || '';
      return { filename, data: body.subarray(split + 4, end) };
    }
    cursor = next;
  }
}

function respond(res, status, value) {
  const body = JSON.stringify(value);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(body) });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/health') return respond(res, 200, { status: 'ok' });
  if (req.method !== 'POST' || req.url !== '/v1/detect') return respond(res, 404, { error: 'not found' });
  if (req.headers.authorization !== `Bearer ${apiKey}`) return respond(res, 401, { error: 'unauthorized' });

  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 32 * 1024 * 1024) return respond(res, 413, { error: 'request too large' });
    chunks.push(chunk);
  }
  const file = parseFile(Buffer.concat(chunks), req.headers['content-type']);
  const dimensions = file && imageSize(file.data);
  if (!file || !dimensions || !dimensions.width || !dimensions.height) return respond(res, 400, { error: 'invalid image or missing file field' });

  if (delayMs) await new Promise(resolve => setTimeout(resolve, delayMs));
  const basename = path.basename(file.filename).replace(/\.[^.]*$/, '');
  if (/poison/i.test(basename)) return respond(res, 500, { error: 'poison input' });
  if (/fail2/i.test(basename) && Number.parseInt(req.headers['x-attempt'] || '1', 10) < 3) {
    return respond(res, 500, { error: 'retry requested' });
  }
  const match = /^c(\d+)_b(\d+)_t(\d+)/i.exec(basename);
  let counts = match ? match.slice(1).map(Number) : [5, 0, 0];
  if (!match || counts.some(n => !Number.isSafeInteger(n) || n > 999)) counts = [5, 0, 0];
  const classes = ['car', 'bus', 'truck'];
  const boxes = [];
  for (let c = 0; c < counts.length; c++) {
    for (let n = 0; n < counts[c]; n++) {
      const col = n % 10, row = Math.floor(n / 10);
      const x1 = Math.floor(col * dimensions.width / 10), y1 = Math.floor(row * dimensions.height / Math.max(1, Math.ceil(counts[c] / 10)));
      const x2 = Math.min(dimensions.width, x1 + Math.max(1, Math.floor(dimensions.width / 12)));
      const y2 = Math.min(dimensions.height, y1 + Math.max(1, Math.floor(dimensions.height / 12)));
      boxes.push({ cls: classes[c], conf: 0.9, xyxy: [x1, y1, x2, y2] });
    }
  }
  return respond(res, 200, {
    server: mockId, batch_size: 1, model_ms: delayMs,
    image: dimensions,
    raw: { boxes, conf_threshold: 0.25, imgsz: Math.max(dimensions.width, dimensions.height) },
    answer: { car: counts[0], bus: counts[1], truck: counts[2] },
  });
});

server.listen(port, '0.0.0.0');

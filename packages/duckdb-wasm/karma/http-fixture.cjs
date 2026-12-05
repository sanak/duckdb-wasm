// Files served under /http-fixture/ for the browser HTTP filesystem tests.
//
// /http-fixture/no-content-length.csv answers like a CDN that compresses on the fly (Cloudflare in front of
// stac.overturemaps.org, duckdb/duckdb-wasm#2341): HEAD, with or without Range, is a 200 without Content-Length,
// and only a ranged GET is a 206 with Content-Length and Content-Range. A GET without Range is refused, so a test
// fails if the runtime falls back to a full download instead of reading the size from Content-Range.

const CSV = Buffer.from('id,name\n1,duck\n2,goose\n3,swan\n');

function httpFixture() {
    return (request, response, next) => {
        const path = request.url.split('?')[0];
        if (path !== '/http-fixture/no-content-length.csv') {
            return next();
        }
        const headers = {
            'Content-Type': 'text/csv',
            'Cache-Control': 'no-store',
        };
        if (request.method === 'HEAD') {
            response.writeHead(200, { ...headers, ETag: 'W/"no-content-length"' });
            response.end();
            return;
        }
        const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range || '');
        if (!range) {
            response.writeHead(403, headers);
            response.end('This fixture serves ranged GET requests only');
            return;
        }
        const begin = Number(range[1]);
        if (begin >= CSV.length) {
            response.writeHead(416, { ...headers, 'Content-Range': `bytes */${CSV.length}` });
            response.end();
            return;
        }
        const end = Math.min(range[2] ? Number(range[2]) : CSV.length - 1, CSV.length - 1);
        const body = CSV.subarray(begin, end + 1);
        response.writeHead(206, {
            ...headers,
            ETag: '"no-content-length"',
            'Accept-Ranges': 'bytes',
            'Content-Length': body.length,
            'Content-Range': `bytes ${begin}-${end}/${CSV.length}`,
        });
        response.end(body);
    };
}

module.exports = { 'middleware:http-fixture': ['factory', httpFixture] };

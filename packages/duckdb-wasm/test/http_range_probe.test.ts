import { AsyncDuckDB, AsyncDuckDBConnection, DuckDBBundle, VoidLogger } from '../src/';

/** Served by karma/http-fixture.cjs: HEAD has no Content-Length and a GET without Range is refused, so the file
 * can only be read when the runtime takes its size from the Content-Range of the one-byte probe */
const NO_CONTENT_LENGTH_CSV = '/http-fixture/no-content-length.csv';

// duckdb/duckdb-wasm#2341
export function testHTTPRangeProbe(resolveBundle: () => DuckDBBundle): void {
    describe('HTTP range probe', () => {
        let db: AsyncDuckDB | null = null;
        let conn: AsyncDuckDBConnection | null = null;

        afterEach(async () => {
            await conn?.close().catch(() => {});
            await db?.terminate().catch(() => {});
            conn = null;
            db = null;
        });

        for (const reliableHeadRequests of [true, false]) {
            it(`takes the file size from Content-Range when HEAD has no Content-Length (reliableHeadRequests: ${reliableHeadRequests})`, async () => {
                const bundle = resolveBundle();
                db = new AsyncDuckDB(new VoidLogger(), new Worker(bundle.mainWorker!));
                await db.instantiate(bundle.mainModule, bundle.pthreadWorker);
                await db.open({
                    filesystem: { forceFullHTTPReads: false, allowFullHTTPReads: true, reliableHeadRequests },
                });
                conn = await db.connect();
                const url = `${location.origin}${NO_CONTENT_LENGTH_CSV}`;
                const result = await conn.query(
                    `SELECT count(*)::INTEGER AS rows, string_agg(name, ',' ORDER BY id) AS names FROM read_csv('${url}')`,
                );
                expect(result.getChildAt(0)?.get(0)).toEqual(3);
                expect(result.getChildAt(1)?.get(0)).toEqual('duck,goose,swan');
            });
        }
    });
}

import { databaseAnswers } from '@/infrastructure/pulse';

export const dynamic = 'force-dynamic';

/** For the uptime checks: 200 only if the site and its database both work. */
export async function GET(): Promise<Response> {
  const url = process.env.AMPLIFY_BACKEND_URL;
  const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
  const database = Boolean(url && key && (await databaseAnswers(url, key)));
  return Response.json(
    { site: 'ok', database: database ? 'ok' : 'down' },
    { status: database ? 200 : 503, headers: { 'cache-control': 'no-store' } },
  );
}

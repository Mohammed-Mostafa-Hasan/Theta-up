import { getSubmissionRepository } from '@/lib/gcp/submissionRepository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET /api/health -> app is up. GET /api/health?deep=1 -> also checks the database connection. */
export async function GET(request: Request) {
  if (new URL(request.url).searchParams.get('deep') !== '1') return Response.json({ status: 'ok' });
  try {
    await getSubmissionRepository().ping();
    return Response.json({ status: 'ok', database: 'connected' });
  } catch (error) {
    const code = (error as { code?: number | string }).code ?? 'unknown';
    return Response.json({ status: 'error', database: 'unreachable', code }, { status: 503 });
  }
}

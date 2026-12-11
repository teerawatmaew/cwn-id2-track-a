import { requirePage } from '../../lib/session';
import ResultsTable from '../../components/ResultsTable';

export const dynamic = 'force-dynamic';

export default async function ResultsPage() {
  const user = await requirePage('/results');
  return (
    <>
      <h1>ผลการนับรถ</h1>
      <ResultsTable canOverride={user.role === 'reviewer'} />
    </>
  );
}

import { requirePage } from '../../lib/session';
import ReportView from '../../components/ReportView';

export const dynamic = 'force-dynamic';

export default async function ReportPage() {
  await requirePage('/report');
  return (
    <>
      <h1>รายงานประจำวัน</h1>
      <ReportView />
    </>
  );
}

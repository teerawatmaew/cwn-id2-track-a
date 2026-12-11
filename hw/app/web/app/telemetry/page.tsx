import { requirePage } from '../../lib/session';
import TelemetryView from '../../components/TelemetryView';

export const dynamic = 'force-dynamic';

export default async function TelemetryPage() {
  await requirePage('/telemetry');
  return (
    <>
      <h1>สถานะระบบ</h1>
      <TelemetryView />
    </>
  );
}

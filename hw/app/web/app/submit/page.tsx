import { requirePage } from '../../lib/session';
import SubmitForm from '../../components/SubmitForm';

export const dynamic = 'force-dynamic';

export default async function SubmitPage() {
  const user = await requirePage('/submit');
  return (
    <>
      <h1>ส่งงานนับรถ</h1>
      <p className="muted">หน่วยงาน {user.unitCode}</p>
      <SubmitForm />
    </>
  );
}

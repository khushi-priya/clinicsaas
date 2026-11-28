import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import EmployeeForm from '../../components/employees/EmployeeForm';
import SuccessMessage from '../../components/common/SuccessMessage';
import Button from '../../components/common/Button';
import { employeeService } from '../../services/employeeService';

export default function CreateEmployee() {
  const navigate = useNavigate();
  const [warn, setWarn] = useState('');
  const [invitationUrl, setInvitationUrl] = useState('');
  const [invitationExpiresAt, setInvitationExpiresAt] = useState(null);
  const [employeeId, setEmployeeId] = useState(null);
  const [doctorMembershipId, setDoctorMembershipId] = useState(null);
  const [copied, setCopied] = useState(false);

  const copyInvitation = async () => {
    try {
      if (!navigator.clipboard) throw new Error('Clipboard access is unavailable');
      await navigator.clipboard.writeText(invitationUrl);
      setCopied(true);
      setWarn('');
    } catch (_) {
      setWarn('Copy is unavailable in this browser. Select the invitation link and copy it manually.');
    }
  };

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-semibold text-slate-900">Add employee</h1><p className="mt-1 text-sm text-slate-500">They'll receive an invitation link to set their password and activate their account.</p></div>
      <SuccessMessage>{warn}</SuccessMessage>
      <div className="card p-6">
        {invitationUrl ? (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-slate-900">Employee invitation created</h2>
            <p className="text-sm text-slate-600">Share this one-time link with the employee. It expires {invitationExpiresAt ? new Date(invitationExpiresAt).toLocaleString() : 'according to the selected invitation period'}.</p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input aria-label="Invitation URL" readOnly className="field min-w-0 flex-1" value={invitationUrl} onFocus={(event) => event.target.select()} />
              <Button type="button" variant="secondary" onClick={copyInvitation}>{copied ? 'Copied' : 'Copy link'}</Button>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <a className="text-sm font-medium text-primary-700 hover:underline" href={invitationUrl} target="_blank" rel="noreferrer">Open invitation link</a>
              {employeeId && <button type="button" className="text-sm font-medium text-primary-700 hover:underline" onClick={() => navigate(`/clinic/employees/${employeeId}`)}>View employee</button>}
              {doctorMembershipId && <button type="button" className="text-sm font-medium text-primary-700 hover:underline" onClick={() => navigate(`/clinic/doctors/${doctorMembershipId}`)}>Set up doctor profile & schedule</button>}
              <button type="button" className="text-sm font-medium text-primary-700 hover:underline" onClick={() => navigate('/clinic/employees')}>Back to employees</button>
            </div>
          </div>
        ) : (
          <EmployeeForm mode="create" onCancel={() => navigate('/clinic/employees')}
            onSubmit={async (body) => {
              const res = await employeeService.create(body);
              const { invitationUrl: returnedUrl, invitationExpiresAt: expiresAt, employee, invitationDelivered } = res.data;
              if (typeof returnedUrl !== 'string' || !returnedUrl) throw new Error('The server did not return an invitation URL. Resend the invitation before sharing it.');
              const parsedUrl = new URL(returnedUrl);
              if (!parsedUrl.searchParams.get('token')) throw new Error('The server returned an invitation URL without its token. Resend the invitation before sharing it.');
              setInvitationUrl(returnedUrl);
              setInvitationExpiresAt(expiresAt);
              setEmployeeId(employee.id);
              setDoctorMembershipId(employee.role?.slug === 'doctor' ? employee.id : null);
              if (invitationDelivered === false) setWarn('The invitation could not be delivered by email or SMS. Share the link below directly with the employee.');
            }} />
        )}
      </div>
    </div>
  );
}

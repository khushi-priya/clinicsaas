import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import EmployeeForm from '../../components/employees/EmployeeForm';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { employeeService } from '../../services/employeeService';
import { errorMessage } from '../../services/api';

export default function EditEmployee() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [emp, setEmp] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { employeeService.get(id).then((r) => setEmp(r.data.employee)).catch((e) => setError(errorMessage(e))); }, [id]);

  if (error) return <ErrorMessage>{error}</ErrorMessage>;
  if (!emp) return <LoadingSpinner />;
  return (
    <div className="space-y-6">
      <div><Link to={`/clinic/employees/${id}`} className="text-sm text-primary-700 hover:underline">← Back</Link><h1 className="mt-2 text-2xl font-semibold text-slate-900">Edit {emp.name}</h1></div>
      <div className="card p-6">
        <EmployeeForm mode="edit" initial={{ name: emp.name, email: emp.email, mobile: emp.mobile, roleId: String(emp.role.id), employmentType: emp.employmentType || '', branchIds: emp.branches.map((b) => b.id), userStatus: emp.userStatus }}
          onCancel={() => navigate(`/clinic/employees/${id}`)}
          onSubmit={async (body) => { await employeeService.update(id, body); navigate(`/clinic/employees/${id}`, { state: { notice: 'Employee updated.' } }); }} />
      </div>
    </div>
  );
}

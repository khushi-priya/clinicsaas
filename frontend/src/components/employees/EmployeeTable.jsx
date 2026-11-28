import { Link } from 'react-router-dom';
import EmployeeStatusBadge from './EmployeeStatusBadge';

export default function EmployeeTable({ employees }) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-100">
        <thead className="bg-slate-50"><tr>
          <th className="th" scope="col">Employee</th><th className="th" scope="col">Role</th><th className="th" scope="col">Branches</th><th className="th" scope="col">Status</th>
        </tr></thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {employees.map((e) => (
            <tr key={e.id} className="hover:bg-mist/60">
              <td className="td">
                <Link to={`/clinic/employees/${e.id}`} className="font-medium text-slate-900 hover:text-primary-700">{e.name}</Link>
                <div className="text-xs text-slate-500">{e.email || e.mobile}</div>
              </td>
              <td className="td">{e.role.name}</td>
              <td className="td text-slate-500">{e.branches.length ? e.branches.map((b) => b.name).join(', ') : '—'}</td>
              <td className="td"><EmployeeStatusBadge status={e.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

import { useNavigate } from 'react-router-dom';
import RoleForm from '../../components/roles/RoleForm';
import { roleService } from '../../services/roleService';

export default function CreateRole() {
  const navigate = useNavigate();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Create custom role</h1>
        <p className="mt-1 text-sm text-slate-500">Name the role and choose what it can do.</p>
      </div>
      <div className="card p-6">
        <RoleForm submitLabel="Create role" onCancel={() => navigate('/clinic/roles')} onSubmit={async (body) => { const res = await roleService.create(body); navigate(`/clinic/roles/${res.data.role.id}`, { replace: true }); }} />
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import RoleForm from '../../components/roles/RoleForm';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { roleService } from '../../services/roleService';
import { errorMessage } from '../../services/api';

export default function EditRole() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [role, setRole] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    roleService.get(id).then((r) => setRole(r.data.role)).catch((e) => setError(errorMessage(e)));
  }, [id]);

  if (error) return <ErrorMessage>{error}</ErrorMessage>;
  if (!role) return <LoadingSpinner />;
  if (!role.isEditable) return <ErrorMessage>System roles are predefined and cannot be edited. Duplicate the role to customise it.</ErrorMessage>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Edit role</h1>
          <p className="mt-1 text-sm text-slate-500">Update the name and description.</p>
        </div>
        <Link to={`/clinic/roles/${role.id}/permissions`} className="text-sm font-medium text-primary-700 hover:underline">Edit permissions →</Link>
      </div>
      <div className="card p-6">
        <RoleForm withPermissions={false} initial={{ name: role.name, description: role.description || '', permissions: [] }} submitLabel="Save changes" onCancel={() => navigate(`/clinic/roles/${id}`)}
          onSubmit={async (body) => { await roleService.update(id, body); navigate(`/clinic/roles/${id}`); }} />
      </div>
    </div>
  );
}

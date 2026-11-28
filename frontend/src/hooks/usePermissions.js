import { useContext } from 'react';
import { PermissionContext } from '../context/PermissionContext';

export const usePermissions = () => useContext(PermissionContext);

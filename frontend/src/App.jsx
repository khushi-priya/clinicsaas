import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { PermissionProvider } from './context/PermissionContext';
import { ClinicProvider } from './context/ClinicContext';
import AppRoutes from './routes/AppRoutes';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <PermissionProvider>
          <ClinicProvider>
            <AppRoutes />
          </ClinicProvider>
        </PermissionProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

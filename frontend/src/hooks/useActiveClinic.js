import { useContext } from 'react';
import { ClinicContext } from '../context/ClinicContext';

export const useActiveClinic = () => useContext(ClinicContext);

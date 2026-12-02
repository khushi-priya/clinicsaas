import api from "./api";

const unwrap = (p) => p.then((r) => r.data);

export const clinicService = {
  // registration
  startClinicRegistration: (payload) =>
    unwrap(api.post("/register/clinic", payload)),
  completeClinicRegistration: () =>
    unwrap(api.post("/register/clinic/complete")),
  startPatientRegistration: (payload) =>
    unwrap(api.post("/register/patient", payload)),
  completePatientRegistration: () =>
    unwrap(api.post("/register/patient/complete")),
  // branches
  dashboardOverview: (params = {}) =>
    unwrap(api.get("/clinic/dashboard/overview", { params })),
  profile: () => unwrap(api.get("/clinic/profile")),
  updateProfile: (body) => unwrap(api.patch("/clinic/profile", body)),
  searchBusinessAddresses: (q) =>
    unwrap(api.get("/clinic/business-address-search", { params: { q } })),
  publishWebsite: (published) =>
    unwrap(api.patch("/clinic/website/publication", { published })),
  websiteReadiness: () => unwrap(api.get("/clinic/website/readiness")),
  websitePreview: () => unwrap(api.get("/clinic/website/preview")),
  mediaStatus: () => unwrap(api.get("/clinic/media/status")),
  media: (purpose) =>
    unwrap(api.get("/clinic/media", { params: purpose ? { purpose } : {} })),
  uploadMedia: (file, purpose, onUploadProgress, relatedEntityId) => {
    const body = new FormData();
    body.append("image", file);
    body.append("purpose", purpose);
    if (relatedEntityId) body.append("relatedEntityId", relatedEntityId);
    return unwrap(
      api.post("/clinic/media", body, {
        onUploadProgress: (event) =>
          onUploadProgress?.(
            event.total ? Math.round((event.loaded * 100) / event.total) : 0,
          ),
      }),
    );
  },
  deleteMedia: (id) => unwrap(api.delete(`/clinic/media/${id}`)),
  publicWebsite: (slug) =>
    unwrap(api.get(`/public/clinics/${encodeURIComponent(slug)}`)),
  publicDiscovery: (params = {}) =>
    unwrap(api.get("/public/discover", { params })),
  settings: () => unwrap(api.get("/clinic/settings")),
  updateSettings: (body) => unwrap(api.patch("/clinic/settings", body)),
  workingHours: () => unwrap(api.get("/clinic/working-hours")),
  updateWorkingHours: (body) => unwrap(api.put("/clinic/working-hours", body)),
  auditLogs: (params = {}) => unwrap(api.get("/clinic/audit-logs", { params })),
  billingSettings: (params = {}) =>
    unwrap(api.get("/clinic/billing-settings", { params })),
  updateBillingSettings: (body, params = {}) =>
    unwrap(api.patch("/clinic/billing-settings", body, { params })),
  invoices: (params = {}) => unwrap(api.get("/clinic/invoices", { params })),
  medicalDocuments: (params = {}) =>
    unwrap(api.get("/clinic/medical-documents", { params })),
  patients: ({ search, ...params } = {}) =>
    unwrap(
      api.get("/clinic/operations/patients", {
        params: { ...params, ...(search ? { q: search } : {}) },
      }),
    ),
  uploadMedicalDocument: (form) =>
    unwrap(api.post("/clinic/medical-documents", form)),
  resendPatientActivation: (id) =>
    unwrap(api.post(`/clinic/operations/patients/${id}/resend-activation`)),
  deleteMedicalDocument: (id) =>
    unwrap(api.delete(`/clinic/medical-documents/${id}`)),
  downloadMedicalDocument: (id) =>
    api.get(`/clinic/medical-documents/${id}/download`, {
      responseType: "blob",
    }),
  previewMedicalDocument: (id) =>
    api.get(`/clinic/medical-documents/${id}/preview`, {
      responseType: "blob",
    }),
  setMedicalDocumentStatus: (id, status) =>
    unwrap(api.patch(`/clinic/medical-documents/${id}/status`, { status })),
  medicalDocumentAudit: (id) =>
    unwrap(api.get(`/clinic/medical-documents/${id}/audit`)),
  consultations: (params = {}) =>
    unwrap(api.get("/clinic/consultations", { params })),
  followUpRecommendations: () => unwrap(api.get('/clinic/follow-up-recommendations')),
  appointments: (params = {}) =>
    unwrap(api.get("/clinic/operations/appointments", { params })),
  queue: (params = {}) =>
    unwrap(api.get("/clinic/operations/queue", { params })),
  labDashboard: (params = {}) =>
    unwrap(api.get("/clinic/lab/dashboard", { params })),
  labCatalogue: (params = {}) =>
    unwrap(api.get("/clinic/lab/catalogue", { params })),
  createLabTest: (body) => unwrap(api.post("/clinic/lab/catalogue", body)),
  updateLabTest: (id, body) =>
    unwrap(api.patch(`/clinic/lab/catalogue/${id}`, body)),
  labOrders: (params = {}) => unwrap(api.get("/clinic/lab/orders", { params })),
  labOrder: (id) => unwrap(api.get(`/clinic/lab/orders/${id}`)),
  createLabOrder: (body) => unwrap(api.post("/clinic/lab/orders", body)),
  collectLabSample: (orderId, itemId, body = {}) =>
    unwrap(
      api.post(`/clinic/lab/orders/${orderId}/items/${itemId}/samples`, body),
    ),
  labSamples: (params = {}) =>
    unwrap(api.get("/clinic/lab/samples", { params })),
  updateLabSample: (id, body) =>
    unwrap(api.patch(`/clinic/lab/samples/${id}/status`, body)),
  labResults: (params = {}) =>
    unwrap(api.get("/clinic/lab/results", { params })),
  saveLabResult: (itemId, body) =>
    unwrap(api.post(`/clinic/lab/order-items/${itemId}/results`, body)),
  submitLabResult: (resultId) =>
    unwrap(api.post(`/clinic/lab/results/${resultId}/submit`)),
  labReports: (params = {}) =>
    unwrap(api.get("/clinic/lab/reports", { params })),
  reviewLabReport: (id, body) =>
    unwrap(api.patch(`/clinic/lab/reports/${id}/review`, body)),
  finalizeLabReport: (id, body) =>
    unwrap(api.patch(`/clinic/lab/reports/${id}/finalize`, body)),
  createConsultation: (body) => unwrap(api.post("/clinic/consultations", body)),
  updateConsultation: (id, body) =>
    unwrap(api.patch(`/clinic/consultations/${id}`, body)),
  finalizeConsultation: (id) =>
    unwrap(api.post(`/clinic/consultations/${id}/finalize`)),
  consultationPrescriptions: (id) =>
    unwrap(api.get(`/clinic/consultations/${id}/prescriptions`)),
  prescriptions: () => unwrap(api.get('/clinic/prescriptions')),
  createConsultationPrescription: (id, body) =>
    unwrap(api.post(`/clinic/consultations/${id}/prescriptions`, body)),
  bookFollowUpAppointment: (id, body) =>
    unwrap(api.post(`/clinic/consultations/${id}/follow-up-appointments`, body)),
  patientMedicalHistory: (patientId) =>
    unwrap(api.get(`/clinic/patients/${patientId}/medical-history`)),
  downloadPatientMedicalDocument: (id) =>
    api.get(`/patient/portal/documents/${id}/download`, {
      responseType: "blob",
    }),
  createInvoice: (body) => unwrap(api.post("/clinic/invoices", body)),
  invoice: (id) => unwrap(api.get(`/clinic/invoices/${id}`)),
  recordInvoicePayment: (id, body) =>
    unwrap(api.post(`/clinic/invoices/${id}/payments`, body)),
  createRazorpayOrder: (id) =>
    unwrap(api.post(`/clinic/invoices/${id}/razorpay/order`)),
  verifyRazorpayPayment: (id, body) =>
    unwrap(api.post(`/clinic/invoices/${id}/razorpay/verify`, body)),
  doctors: (params = {}) => unwrap(api.get("/clinic/doctors", { params })),
  doctor: (membershipId) => unwrap(api.get(`/clinic/doctors/${membershipId}`)),
  updateDoctor: (membershipId, body) =>
    unwrap(api.put(`/clinic/doctors/${membershipId}`, body)),
  createDoctorLeave: (membershipId, body) =>
    unwrap(api.post(`/clinic/doctors/${membershipId}/leaves`, body)),
  cancelDoctorLeave: (membershipId, leaveId) =>
    unwrap(
      api.patch(`/clinic/doctors/${membershipId}/leaves/${leaveId}/cancel`),
    ),
  appointmentSlots: (params) =>
    unwrap(api.get("/clinic/operations/appointment-slots", { params })),
  services: (params = {}) => unwrap(api.get("/clinic/services", { params })),
  service: (id) => unwrap(api.get(`/clinic/services/${id}`)),
  createService: (body) => unwrap(api.post("/clinic/services", body)),
  updateService: (id, body) =>
    unwrap(api.patch(`/clinic/services/${id}`, body)),
  setServiceStatus: (id, status) =>
    unwrap(api.patch(`/clinic/services/${id}/status`, { status })),
  packages: (params = {}) => unwrap(api.get("/clinic/packages", { params })),
  package: (id) => unwrap(api.get(`/clinic/packages/${id}`)),
  createPackage: (body) => unwrap(api.post("/clinic/packages", body)),
  updatePackage: (id, body) =>
    unwrap(api.patch(`/clinic/packages/${id}`, body)),
  branches: () => unwrap(api.get("/clinic/branches")),
  createBranch: (body) => unwrap(api.post("/clinic/branches", body)),
  updateBranch: (id, body) => unwrap(api.patch(`/clinic/branches/${id}`, body)),
  manageBranches: (params) =>
    unwrap(api.get("/clinic/branches/manage", { params })),
  branch: (id) => unwrap(api.get(`/clinic/branches/${id}`)),
  setBranchStatus: (id, status) =>
    unwrap(api.patch(`/clinic/branches/${id}/status`, { status })),
  // platform administration (super admin)
  superAdminDashboard: (params = {}) =>
    unwrap(api.get("/super-admin/dashboard", { params })),
  clinicRequests: (params = {}) =>
    unwrap(api.get("/super-admin/clinic-requests", { params })),
  clinicRequest: (id) => unwrap(api.get(`/super-admin/clinic-requests/${id}`)),
  approveClinicRequest: (id) =>
    unwrap(api.post(`/super-admin/clinic-requests/${id}/approve`)),
  rejectClinicRequest: (id, reason) =>
    unwrap(api.post(`/super-admin/clinic-requests/${id}/reject`, { reason })),
  adminClinics: (params = {}) =>
    unwrap(api.get("/super-admin/clinics", { params })),
  createAdminClinic: (body) => unwrap(api.post("/super-admin/clinics", body)),
  adminClinic: (id) => unwrap(api.get(`/super-admin/clinics/${id}`)),
  updateAdminClinic: (id, body) =>
    unwrap(api.patch(`/super-admin/clinics/${id}`, body)),
  suspendClinic: (id, reason) =>
    unwrap(api.patch(`/super-admin/clinics/${id}/suspend`, { reason })),
  reactivateClinic: (id) =>
    unwrap(api.patch(`/super-admin/clinics/${id}/reactivate`)),
  clinicCategories: (params = {}) =>
    unwrap(api.get("/super-admin/categories", { params })),
  clinicCategory: (id) => unwrap(api.get(`/super-admin/categories/${id}`)),
  createClinicCategory: (body) =>
    unwrap(api.post("/super-admin/categories", body)),
  updateClinicCategory: (id, body) =>
    unwrap(api.patch(`/super-admin/categories/${id}`, body)),
  setClinicCategoryStatus: (id, status) =>
    unwrap(api.patch(`/super-admin/categories/${id}/status`, { status })),
  deleteClinicCategory: (id) =>
    unwrap(api.delete(`/super-admin/categories/${id}`)),
  publicSpecialities: () => unwrap(api.get("/public/specialities")),
  adminUsers: (params = {}) =>
    unwrap(api.get("/super-admin/users", { params })),
  adminUser: (id) => unwrap(api.get(`/super-admin/users/${id}`)),
  updateAdminUser: (id, body) =>
    unwrap(api.patch(`/super-admin/users/${id}`, body)),
  setAdminUserStatus: (id, status) =>
    unwrap(api.patch(`/super-admin/users/${id}/status`, { status })),
  deleteAdminUser: (id) => unwrap(api.delete(`/super-admin/users/${id}`)),
  adminUserInviteOptions: (clinicId) =>
    unwrap(api.get(`/super-admin/clinics/${clinicId}/user-options`)),
  inviteAdminUser: (body) =>
    unwrap(api.post("/super-admin/users/invite", body)),
  adminStaff: (params = {}) =>
    unwrap(api.get("/super-admin/staff", { params })),
  adminStaffMember: (id) => unwrap(api.get(`/super-admin/staff/${id}`)),
  inviteAdminStaff: (body) => unwrap(api.post("/super-admin/staff", body)),
  updateAdminStaff: (id, body) =>
    unwrap(api.patch(`/super-admin/staff/${id}`, body)),
  setAdminStaffStatus: (id, status) =>
    unwrap(api.patch(`/super-admin/staff/${id}/status`, { status })),
  resendAdminStaffInvitation: (id) =>
    unwrap(api.post(`/super-admin/staff/${id}/resend-invitation`)),
  revokeAdminStaffInvitation: (id) =>
    unwrap(api.post(`/super-admin/staff/${id}/revoke-invitation`)),
  removeAdminStaffAccess: (id) =>
    unwrap(api.delete(`/super-admin/staff/${id}`)),
  adminPatients: (params = {}) =>
    unwrap(api.get("/super-admin/patients", { params })),
  registerAdminGlobalPatient: (body) => unwrap(api.post("/super-admin/patients/register", body)),
  linkAdminPatientToClinic: (body) => unwrap(api.post("/super-admin/clinic-patients/link", body)),
  adminPatient: (id) => unwrap(api.get(`/super-admin/patients/${id}`)),
  updateAdminPatient: (id, body) =>
    unwrap(api.patch(`/super-admin/patients/${id}`, body)),
  setAdminPatientStatus: (id, status) =>
    unwrap(api.patch(`/super-admin/patients/${id}/status`, { status })),
  adminClinicPatientRegistrations: (params = {}) =>
    unwrap(api.get("/super-admin/clinic-patients", { params })),
  registerAdminClinicPatient: (body) =>
    unwrap(api.post("/super-admin/clinic-patients", body)),
  adminClinicPatient: (id) =>
    unwrap(api.get(`/super-admin/clinic-patients/${id}`)),
  setAdminClinicPatientStatus: (id, status) =>
    unwrap(api.patch(`/super-admin/clinic-patients/${id}/status`, { status })),
  adminClinicBranches: (clinicId) =>
    unwrap(api.get(`/super-admin/clinics/${clinicId}/branches`)),
  adminPlans: (params = {}) =>
    unwrap(api.get("/super-admin/plans", { params })),
  adminPlan: (id) => unwrap(api.get(`/super-admin/plans/${id}`)),
  createAdminPlan: (body) => unwrap(api.post("/super-admin/plans", body)),
  updateAdminPlan: (id, body) =>
    unwrap(api.patch(`/super-admin/plans/${id}`, body)),
  setAdminPlanStatus: (id, status) =>
    unwrap(api.patch(`/super-admin/plans/${id}/status`, { status })),
  deleteAdminPlan: (id) => unwrap(api.delete(`/super-admin/plans/${id}`)),
  adminModules: (params = {}) =>
    unwrap(api.get("/super-admin/modules", { params })),
  createAdminModule: (body) => unwrap(api.post("/super-admin/modules", body)),
  updateAdminModule: (id, body) =>
    unwrap(api.patch(`/super-admin/modules/${id}`, body)),
  setAdminModuleAvailability: (id, isAvailable) =>
    unwrap(
      api.patch(`/super-admin/modules/${id}/availability`, { isAvailable }),
    ),
  deleteAdminModule: (id) => unwrap(api.delete(`/super-admin/modules/${id}`)),
  adminSubscriptions: (params = {}) =>
    unwrap(api.get("/super-admin/subscriptions", { params })),
  adminSubscription: (id) =>
    unwrap(api.get(`/super-admin/subscriptions/${id}`)),
  createAdminSubscription: (body) =>
    unwrap(api.post("/super-admin/subscriptions", body)),
  changeAdminSubscriptionPlan: (id, planId) =>
    unwrap(api.patch(`/super-admin/subscriptions/${id}/plan`, { planId })),
  cancelAdminSubscription: (id) =>
    unwrap(api.post(`/super-admin/subscriptions/${id}/cancel`)),
  renewAdminSubscription: (id) =>
    unwrap(api.post(`/super-admin/subscriptions/${id}/renew`)),
  extendAdminSubscriptionGrace: (id, days) =>
    unwrap(api.post(`/super-admin/subscriptions/${id}/grace-period`, { days })),
  issueAdminInvoice: (id, body) =>
    unwrap(api.post(`/super-admin/subscriptions/${id}/invoices`, body)),
  adminPayments: (params = {}) =>
    unwrap(api.get("/super-admin/payments", { params })),
  adminInvoices: (params = {}) =>
    unwrap(api.get("/super-admin/invoices", { params })),
  adminInvoice: (id) => unwrap(api.get(`/super-admin/invoices/${id}`)),
  adminBranches: (params = {}) =>
    unwrap(api.get("/super-admin/branches", { params })),
  createAdminBranch: (body) => unwrap(api.post("/super-admin/branches", body)),
  adminBranch: (id) => unwrap(api.get(`/super-admin/branches/${id}`)),
  updateAdminBranch: (id, body) =>
    unwrap(api.patch(`/super-admin/branches/${id}`, body)),
  setAdminBranchStatus: (id, status) =>
    unwrap(api.patch(`/super-admin/branches/${id}/status`, { status })),
  deleteAdminBranch: (id) => unwrap(api.delete(`/super-admin/branches/${id}`)),
  adminPlatformReports: (params = {}) =>
    unwrap(api.get("/super-admin/reports", { params })),
  adminAuditLogs: (params = {}) =>
    unwrap(api.get("/super-admin/audit-logs", { params })),
  adminSupportTickets: (params = {}) =>
    unwrap(api.get("/super-admin/support/tickets", { params })),
  adminSupportTicket: (id) =>
    unwrap(api.get(`/super-admin/support/tickets/${id}`)),
  updateAdminSupportTicket: (id, body) =>
    unwrap(api.patch(`/super-admin/support/tickets/${id}`, body)),
  replyAdminSupportTicket: (id, body) =>
    unwrap(api.post(`/super-admin/support/tickets/${id}/replies`, body)),
  clinicSupportTickets: (params = {}) =>
    unwrap(api.get("/clinic/support-tickets", { params })),
  createClinicSupportTicket: (body) =>
    unwrap(api.post("/clinic/support-tickets", body)),
  clinicSupportTicket: (id) => unwrap(api.get(`/clinic/support-tickets/${id}`)),
  replyClinicSupportTicket: (id, body) =>
    unwrap(api.post(`/clinic/support-tickets/${id}/replies`, body)),
  clinicSubscriptionEntitlements: () =>
    unwrap(api.get("/clinic/subscription/entitlements")),
  patientPortalProfile: () => unwrap(api.get("/patient/portal/profile")),
  updatePatientPortalProfile: (body) =>
    unwrap(api.patch("/patient/portal/profile", body)),
  linkPatientClinicRecord: (body) =>
    unwrap(api.post("/patient/portal/records/link", body)),
  patientPortalDashboard: () => unwrap(api.get("/patient/portal/dashboard")),
  patientPortalAppointments: () =>
    unwrap(api.get("/patient/portal/appointments")),
  patientPortalRecords: () => unwrap(api.get("/patient/portal/records")),
  patientPortalInvoices: () => unwrap(api.get("/patient/portal/invoices")),
  patientPortalDiscover: (params = {}) =>
    unwrap(api.get("/patient/portal/discover", { params })),
  patientPortalSlots: (params) =>
    unwrap(api.get("/patient/portal/appointment-slots", { params })),
  patientPortalBook: (body) =>
    unwrap(api.post("/patient/portal/appointments", body)),
};

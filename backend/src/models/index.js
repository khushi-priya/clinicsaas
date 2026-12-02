'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const User = require('./User')(sequelize, DataTypes);
const Clinic = require('./Clinic')(sequelize, DataTypes);
const ClinicWorkingHour = require('./ClinicWorkingHour')(sequelize, DataTypes);
const ClinicHoliday = require('./ClinicHoliday')(sequelize, DataTypes);
const Branch = require('./Branch')(sequelize, DataTypes);
const BranchWorkingHour = require('./BranchWorkingHour')(sequelize, DataTypes);
const BranchHoliday = require('./BranchHoliday')(sequelize, DataTypes);
const BranchManagerAssignment = require('./BranchManagerAssignment')(sequelize, DataTypes);
const Role = require('./Role')(sequelize, DataTypes);
const Permission = require('./Permission')(sequelize, DataTypes);
const ClinicMembership = require('./ClinicMembership')(sequelize, DataTypes);
const RolePermission = require('./RolePermission')(sequelize, DataTypes);
const UserBranch = require('./UserBranch')(sequelize, DataTypes);
const Invitation = require('./Invitation')(sequelize, DataTypes);
const OTPVerification = require('./OTPVerification')(sequelize, DataTypes);
const PasswordResetToken = require('./PasswordResetToken')(sequelize, DataTypes);
const AuditLog = require('./AuditLog')(sequelize, DataTypes);
const UserPlatformRole = require('./UserPlatformRole')(sequelize, DataTypes);
const PatientProfile = require('./PatientProfile')(sequelize, DataTypes);
const ClinicApprovalRequest = require('./ClinicApprovalRequest')(sequelize, DataTypes);
const DoctorProfile = require('./DoctorProfile')(sequelize, DataTypes);
const DoctorBranchSetting = require('./DoctorBranchSetting')(sequelize, DataTypes);
const DoctorSchedule = require('./DoctorSchedule')(sequelize, DataTypes);
const DoctorLeave = require('./DoctorLeave')(sequelize, DataTypes);
const BillingSetting = require('./BillingSetting')(sequelize, DataTypes);
const ClinicServiceItem = require('./ClinicServiceItem')(sequelize, DataTypes);
const ServiceBranch = require('./ServiceBranch')(sequelize, DataTypes);
const ClinicPackage = require('./ClinicPackage')(sequelize, DataTypes);
const PackageBranch = require('./PackageBranch')(sequelize, DataTypes);
const PackageService = require('./PackageService')(sequelize, DataTypes);
const MediaAsset = require('./MediaAsset')(sequelize, DataTypes);
const ClinicPatient = require('./ClinicPatient')(sequelize, DataTypes);
const ClinicAppointment = require('./ClinicAppointment')(sequelize, DataTypes);
const ClinicQueueEntry = require('./ClinicQueueEntry')(sequelize, DataTypes);
const ClinicCategory = require('./ClinicCategory')(sequelize, DataTypes);
const ClinicSpeciality = require('./ClinicSpeciality')(sequelize, DataTypes);
const SubscriptionPlan = require('./SubscriptionPlan')(sequelize, DataTypes);
const PlatformModule = require('./PlatformModule')(sequelize, DataTypes);
const SubscriptionPlanModule = require('./SubscriptionPlanModule')(sequelize, DataTypes);
const ClinicSubscription = require('./ClinicSubscription')(sequelize, DataTypes);
const SubscriptionEvent = require('./SubscriptionEvent')(sequelize, DataTypes);
const SubscriptionPayment = require('./SubscriptionPayment')(sequelize, DataTypes);
const SubscriptionInvoice = require('./SubscriptionInvoice')(sequelize, DataTypes);
const ClinicInvoice = require('./ClinicInvoice')(sequelize, DataTypes);
const ClinicInvoicePayment = require('./ClinicInvoicePayment')(sequelize, DataTypes);
const ClinicConsultation = require('./ClinicConsultation')(sequelize, DataTypes);
const ClinicPrescription = require('./ClinicPrescription')(sequelize, DataTypes);
const ClinicVital = require('./ClinicVital')(sequelize, DataTypes);
const ClinicTriageRecord = require('./ClinicTriageRecord')(sequelize, DataTypes);
const PatientMedicalDocument = require('./PatientMedicalDocument')(sequelize, DataTypes);
const SupportTicket = require('./SupportTicket')(sequelize, DataTypes);
const SupportTicketReply = require('./SupportTicketReply')(sequelize, DataTypes);
const ClinicLabTest = require('./ClinicLabTest')(sequelize, DataTypes);
const ClinicLabOrder = require('./ClinicLabOrder')(sequelize, DataTypes);
const ClinicLabOrderItem = require('./ClinicLabOrderItem')(sequelize, DataTypes);
const ClinicLabSample = require('./ClinicLabSample')(sequelize, DataTypes);
const ClinicLabResult = require('./ClinicLabResult')(sequelize, DataTypes);
const ClinicLabReport = require('./ClinicLabReport')(sequelize, DataTypes);
const ClinicLabEvent = require('./ClinicLabEvent')(sequelize, DataTypes);

/* ---------------------------------------------------------------- associations */

// User <-> Clinic through ClinicMembership (many-to-many)
Clinic.belongsToMany(ClinicCategory, { through: ClinicSpeciality, foreignKey: 'clinicId', otherKey: 'categoryId', as: 'categories' });
ClinicCategory.belongsToMany(Clinic, { through: ClinicSpeciality, foreignKey: 'categoryId', otherKey: 'clinicId', as: 'clinics' });
Clinic.hasMany(ClinicSpeciality, { foreignKey: 'clinicId', as: 'specialityLinks' });
ClinicSpeciality.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });
ClinicCategory.hasMany(ClinicSpeciality, { foreignKey: 'categoryId', as: 'clinicLinks' });
ClinicSpeciality.belongsTo(ClinicCategory, { foreignKey: 'categoryId', as: 'category' });

User.belongsToMany(Clinic, { through: ClinicMembership, foreignKey: 'userId', otherKey: 'clinicId', as: 'clinics' });
Clinic.belongsToMany(User, { through: ClinicMembership, foreignKey: 'clinicId', otherKey: 'userId', as: 'users' });
Clinic.hasMany(BillingSetting, { foreignKey: 'clinicId', as: 'billingSettings' });
BillingSetting.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });
Clinic.hasMany(ClinicInvoice, { foreignKey: 'clinicId', as: 'invoices' });
ClinicInvoice.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });
ClinicPatient.hasMany(ClinicInvoice, { foreignKey: 'patientId', as: 'invoices' });
ClinicInvoice.belongsTo(ClinicPatient, { foreignKey: 'patientId', as: 'patient' });
Branch.hasMany(ClinicInvoice, { foreignKey: 'branchId', as: 'invoices' });
ClinicInvoice.belongsTo(Branch, { foreignKey: 'branchId', as: 'branch' });
ClinicInvoice.hasMany(ClinicInvoicePayment, { foreignKey: 'invoiceId', as: 'payments' });
ClinicInvoicePayment.belongsTo(ClinicInvoice, { foreignKey: 'invoiceId', as: 'invoice' });
Clinic.hasMany(ClinicInvoicePayment, { foreignKey: 'clinicId', as: 'invoicePayments' });
ClinicInvoicePayment.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });
Clinic.hasMany(ClinicConsultation, { foreignKey: 'clinicId', as: 'consultations' });
ClinicConsultation.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });
ClinicPatient.hasMany(ClinicConsultation, { foreignKey: 'patientId', as: 'consultations' });
ClinicConsultation.belongsTo(ClinicPatient, { foreignKey: 'patientId', as: 'patient' });
ClinicAppointment.hasOne(ClinicConsultation, { foreignKey: 'appointmentId', as: 'consultation' });
ClinicConsultation.hasMany(ClinicAppointment, { foreignKey: 'followUpOfConsultationId', as: 'followUpAppointments' });
ClinicAppointment.belongsTo(ClinicConsultation, { foreignKey: 'followUpOfConsultationId', as: 'followUpOfConsultation' });
ClinicConsultation.belongsTo(ClinicAppointment, { foreignKey: 'appointmentId', as: 'appointment' });
ClinicMembership.hasMany(ClinicConsultation, { foreignKey: 'doctorMembershipId', as: 'consultations' });
ClinicConsultation.belongsTo(ClinicMembership, { foreignKey: 'doctorMembershipId', as: 'doctor' });
Branch.hasMany(ClinicConsultation, { foreignKey: 'branchId', as: 'consultations' });
ClinicConsultation.belongsTo(Branch, { foreignKey: 'branchId', as: 'branch' });
ClinicConsultation.hasMany(ClinicPrescription, { foreignKey: 'consultationId', as: 'prescriptions' });
ClinicPrescription.belongsTo(ClinicConsultation, { foreignKey: 'consultationId', as: 'consultation' });
ClinicPrescription.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });
ClinicPrescription.belongsTo(ClinicPatient, { foreignKey: 'patientId', as: 'patient' });
ClinicPrescription.belongsTo(ClinicMembership, { foreignKey: 'doctorMembershipId', as: 'doctor' });
ClinicPrescription.belongsTo(Branch, { foreignKey: 'branchId', as: 'branch' });
Clinic.hasMany(ClinicVital, { foreignKey: 'clinicId', as: 'vitals' });
ClinicVital.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });
ClinicPatient.hasMany(ClinicVital, { foreignKey: 'patientId', as: 'vitals' });
ClinicVital.belongsTo(ClinicPatient, { foreignKey: 'patientId', as: 'patient' });
ClinicAppointment.hasMany(ClinicVital, { foreignKey: 'appointmentId', as: 'vitals' });
ClinicVital.belongsTo(ClinicAppointment, { foreignKey: 'appointmentId', as: 'appointment' });
User.hasMany(ClinicVital, { foreignKey: 'recordedBy', as: 'recordedVitals' });
ClinicVital.belongsTo(User, { foreignKey: 'recordedBy', as: 'recorder' });
ClinicConsultation.hasMany(ClinicVital, { foreignKey: 'consultationId', as: 'vitals' });
ClinicVital.belongsTo(ClinicConsultation, { foreignKey: 'consultationId', as: 'consultation' });
ClinicAppointment.hasOne(ClinicTriageRecord, { foreignKey: 'appointmentId', as: 'triageRecord' });
ClinicTriageRecord.belongsTo(ClinicAppointment, { foreignKey: 'appointmentId', as: 'appointment' });
ClinicTriageRecord.belongsTo(ClinicPatient, { foreignKey: 'patientId', as: 'patient' });
ClinicTriageRecord.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });
ClinicTriageRecord.belongsTo(Branch, { foreignKey: 'branchId', as: 'branch' });
ClinicTriageRecord.belongsTo(User, { foreignKey: 'enteredBy', as: 'enteredByUser' });
ClinicTriageRecord.belongsTo(User, { foreignKey: 'completedBy', as: 'completedByUser' });
Clinic.hasMany(PatientMedicalDocument, { foreignKey: 'clinicId', as: 'medicalDocuments' });
PatientMedicalDocument.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });
ClinicPatient.hasMany(PatientMedicalDocument, { foreignKey: 'patientId', as: 'documents' });
PatientMedicalDocument.belongsTo(ClinicPatient, { foreignKey: 'patientId', as: 'patient' });
Branch.hasMany(PatientMedicalDocument, { foreignKey: 'branchId', as: 'medicalDocuments' });
PatientMedicalDocument.belongsTo(Branch, { foreignKey: 'branchId', as: 'branch' });
ClinicConsultation.hasMany(PatientMedicalDocument, { foreignKey: 'consultationId', as: 'documents' });
PatientMedicalDocument.belongsTo(ClinicConsultation, { foreignKey: 'consultationId', as: 'consultation' });
User.hasMany(PatientMedicalDocument, { foreignKey: 'uploadedBy', as: 'uploadedMedicalDocuments' });
PatientMedicalDocument.belongsTo(User, { foreignKey: 'uploadedBy', as: 'uploader' });

Clinic.hasMany(ClinicLabTest, { foreignKey: 'clinicId', as: 'labTests' });
ClinicLabTest.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });
Clinic.hasMany(ClinicLabOrder, { foreignKey: 'clinicId', as: 'labOrders' });
ClinicLabOrder.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });
ClinicLabOrder.belongsTo(Branch, { foreignKey: 'branchId', as: 'branch' });
ClinicLabOrder.belongsTo(ClinicPatient, { foreignKey: 'patientId', as: 'patient' });
ClinicLabOrder.belongsTo(ClinicMembership, { foreignKey: 'doctorMembershipId', as: 'doctor' });
ClinicLabOrder.belongsTo(ClinicAppointment, { foreignKey: 'appointmentId', as: 'appointment' });
ClinicLabOrder.belongsTo(ClinicConsultation, { foreignKey: 'consultationId', as: 'consultation' });
ClinicLabOrder.hasMany(ClinicLabOrderItem, { foreignKey: 'orderId', as: 'items' });
ClinicLabOrderItem.belongsTo(ClinicLabOrder, { foreignKey: 'orderId', as: 'order' });
ClinicLabOrderItem.belongsTo(ClinicLabTest, { foreignKey: 'testId', as: 'test' });
ClinicLabOrderItem.hasMany(ClinicLabSample, { foreignKey: 'orderItemId', as: 'samples' });
ClinicLabSample.belongsTo(ClinicLabOrderItem, { foreignKey: 'orderItemId', as: 'orderItem' });
ClinicLabSample.belongsTo(ClinicLabOrder, { foreignKey: 'orderId', as: 'order' });
ClinicLabSample.belongsTo(Branch, { foreignKey: 'branchId', as: 'branch' });
ClinicLabSample.belongsTo(User, { foreignKey: 'collectedBy', as: 'collector' });
ClinicLabOrderItem.hasOne(ClinicLabResult, { foreignKey: 'orderItemId', as: 'result' });
ClinicLabResult.belongsTo(ClinicLabOrderItem, { foreignKey: 'orderItemId', as: 'orderItem' });
ClinicLabResult.belongsTo(ClinicLabSample, { foreignKey: 'sampleId', as: 'sample' });
ClinicLabResult.belongsTo(ClinicLabOrder, { foreignKey: 'orderId', as: 'order' });
ClinicLabOrderItem.hasOne(ClinicLabReport, { foreignKey: 'orderItemId', as: 'report' });
ClinicLabReport.belongsTo(ClinicLabOrderItem, { foreignKey: 'orderItemId', as: 'orderItem' });
ClinicLabResult.hasOne(ClinicLabReport, { foreignKey: 'resultId', as: 'report' });
ClinicLabReport.belongsTo(ClinicLabResult, { foreignKey: 'resultId', as: 'result' });
ClinicLabReport.belongsTo(ClinicLabOrder, { foreignKey: 'orderId', as: 'order' });
ClinicLabReport.belongsTo(Branch, { foreignKey: 'branchId', as: 'branch' });
ClinicLabOrder.hasMany(ClinicLabEvent, { foreignKey: 'orderId', as: 'events' });
ClinicLabEvent.belongsTo(ClinicLabOrder, { foreignKey: 'orderId', as: 'order' });
ClinicLabEvent.belongsTo(User, { foreignKey: 'actorId', as: 'actor' });
Branch.hasMany(BillingSetting, { foreignKey: 'branchId', as: 'billingSettings' });
BillingSetting.belongsTo(Branch, { foreignKey: 'branchId', as: 'branch' });
Clinic.hasMany(MediaAsset, { foreignKey: 'clinicId', as: 'mediaAssets' });
MediaAsset.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });
User.hasMany(MediaAsset, { foreignKey: 'uploadedBy', as: 'uploadedMedia' });
MediaAsset.belongsTo(User, { foreignKey: 'uploadedBy', as: 'uploader' });
User.hasMany(ClinicPatient, { foreignKey: 'userId', as: 'clinicPatientRecords' });
ClinicPatient.belongsTo(User, { foreignKey: 'userId', as: 'portalUser' });
Clinic.hasMany(ClinicPatient, { foreignKey: 'clinicId', as: 'patients' });
ClinicPatient.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });
Branch.hasMany(ClinicPatient, { foreignKey: 'branchId', as: 'patients' });
ClinicPatient.belongsTo(Branch, { foreignKey: 'branchId', as: 'branch' });
Clinic.hasMany(ClinicSubscription, { foreignKey: 'clinicId', as: 'subscriptions' });
ClinicSubscription.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });
SubscriptionPlan.hasMany(ClinicSubscription, { foreignKey: 'planId', as: 'subscriptions' });
ClinicSubscription.belongsTo(SubscriptionPlan, { foreignKey: 'planId', as: 'plan' });
SubscriptionPlan.belongsToMany(PlatformModule, { through: SubscriptionPlanModule, foreignKey: 'planId', otherKey: 'moduleId', as: 'modules' });
PlatformModule.belongsToMany(SubscriptionPlan, { through: SubscriptionPlanModule, foreignKey: 'moduleId', otherKey: 'planId', as: 'plans' });
SubscriptionPlan.hasMany(SubscriptionPlanModule, { foreignKey: 'planId', as: 'moduleLinks' });
SubscriptionPlanModule.belongsTo(SubscriptionPlan, { foreignKey: 'planId', as: 'plan' });
SubscriptionPlanModule.belongsTo(PlatformModule, { foreignKey: 'moduleId', as: 'module' });
ClinicSubscription.hasMany(SubscriptionEvent, { foreignKey: 'subscriptionId', as: 'events' });
SubscriptionEvent.belongsTo(ClinicSubscription, { foreignKey: 'subscriptionId', as: 'subscription' });
ClinicSubscription.hasMany(SubscriptionPayment, { foreignKey: 'subscriptionId', as: 'payments' });
SubscriptionPayment.belongsTo(ClinicSubscription, { foreignKey: 'subscriptionId', as: 'subscription' });
Clinic.hasMany(SubscriptionPayment, { foreignKey: 'clinicId', as: 'subscriptionPayments' });
SubscriptionPayment.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });
SubscriptionPayment.hasMany(SubscriptionInvoice, { foreignKey: 'paymentId', as: 'invoices' });
SubscriptionInvoice.belongsTo(SubscriptionPayment, { foreignKey: 'paymentId', as: 'payment' });
ClinicSubscription.hasMany(SubscriptionInvoice, { foreignKey: 'subscriptionId', as: 'invoices' });
SubscriptionInvoice.belongsTo(ClinicSubscription, { foreignKey: 'subscriptionId', as: 'subscription' });
Clinic.hasMany(SubscriptionInvoice, { foreignKey: 'clinicId', as: 'subscriptionInvoices' });
SubscriptionInvoice.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });
Clinic.hasMany(SupportTicket, { foreignKey: 'clinicId', as: 'supportTickets' });
SupportTicket.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });
SupportTicket.belongsTo(User, { foreignKey: 'createdBy', as: 'creator' });
SupportTicket.belongsTo(User, { foreignKey: 'assignedTo', as: 'assignee' });
SupportTicket.hasMany(SupportTicketReply, { foreignKey: 'ticketId', as: 'replies' });
SupportTicketReply.belongsTo(SupportTicket, { foreignKey: 'ticketId', as: 'ticket' });
SupportTicketReply.belongsTo(User, { foreignKey: 'authorId', as: 'author' });
Clinic.hasMany(ClinicAppointment, { foreignKey: 'clinicId', as: 'appointments' });
ClinicAppointment.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });
ClinicPatient.hasMany(ClinicAppointment, { foreignKey: 'patientId', as: 'appointments' });
ClinicAppointment.belongsTo(ClinicPatient, { foreignKey: 'patientId', as: 'patient' });
ClinicMembership.hasMany(ClinicAppointment, { foreignKey: 'doctorMembershipId', as: 'doctorAppointments' });
ClinicAppointment.belongsTo(ClinicMembership, { foreignKey: 'doctorMembershipId', as: 'doctor' });
Branch.hasMany(ClinicAppointment, { foreignKey: 'branchId', as: 'appointments' });
ClinicAppointment.belongsTo(Branch, { foreignKey: 'branchId', as: 'branch' });
ClinicAppointment.hasOne(ClinicQueueEntry, { foreignKey: 'appointmentId', as: 'queueEntry' });
ClinicQueueEntry.belongsTo(ClinicAppointment, { foreignKey: 'appointmentId', as: 'appointment' });
Branch.hasMany(ClinicQueueEntry, { foreignKey: 'branchId', as: 'queueEntries' });
ClinicQueueEntry.belongsTo(Branch, { foreignKey: 'branchId', as: 'branch' });
ClinicQueueEntry.belongsTo(User, { foreignKey: 'triageStartedBy', as: 'triageStarter' });
ClinicQueueEntry.belongsTo(User, { foreignKey: 'triageCompletedBy', as: 'triageCompleter' });
ClinicQueueEntry.belongsTo(User, { foreignKey: 'triageSkippedBy', as: 'triageSkipper' });

// Membership belongs to User, Clinic and Role (+ the reverse has-many sides)
ClinicMembership.belongsTo(User, { foreignKey: 'userId', as: 'user' });
ClinicMembership.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });
ClinicMembership.belongsTo(Role, { foreignKey: 'roleId', as: 'role' });
User.hasMany(ClinicMembership, { foreignKey: 'userId', as: 'memberships' });
Clinic.hasMany(ClinicMembership, { foreignKey: 'clinicId', as: 'memberships' });
Role.hasMany(ClinicMembership, { foreignKey: 'roleId', as: 'memberships' });

// Clinic <-> Branch
Clinic.hasMany(Branch, { foreignKey: 'clinicId', as: 'branches' });
Branch.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });
Clinic.hasMany(DoctorProfile, { foreignKey: 'clinicId', as: 'doctorProfiles' });
DoctorProfile.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });
ClinicMembership.hasOne(DoctorProfile, { foreignKey: 'membershipId', as: 'doctorProfile' });
DoctorProfile.belongsTo(ClinicMembership, { foreignKey: 'membershipId', as: 'membership' });
ClinicMembership.hasMany(DoctorBranchSetting, { foreignKey: 'membershipId', as: 'doctorBranchSettings' });
DoctorBranchSetting.belongsTo(ClinicMembership, { foreignKey: 'membershipId', as: 'membership' });
Branch.hasMany(DoctorBranchSetting, { foreignKey: 'branchId', as: 'doctorSettings' });
DoctorBranchSetting.belongsTo(Branch, { foreignKey: 'branchId', as: 'branch' });
ClinicMembership.hasMany(DoctorSchedule, { foreignKey: 'membershipId', as: 'doctorSchedules' });
DoctorSchedule.belongsTo(ClinicMembership, { foreignKey: 'membershipId', as: 'membership' });
Branch.hasMany(DoctorSchedule, { foreignKey: 'branchId', as: 'doctorSchedules' });
DoctorSchedule.belongsTo(Branch, { foreignKey: 'branchId', as: 'branch' });
Clinic.hasMany(ClinicWorkingHour, { foreignKey: 'clinicId', as: 'workingHours' });
ClinicWorkingHour.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });
Clinic.hasMany(ClinicHoliday, { foreignKey: 'clinicId', as: 'holidays' });
ClinicHoliday.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });
Branch.belongsTo(User, { foreignKey: 'managerUserId', as: 'manager' });
Clinic.hasMany(ClinicServiceItem, { foreignKey: 'clinicId', as: 'services' });
ClinicServiceItem.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });
ClinicServiceItem.belongsToMany(Branch, { through: ServiceBranch, foreignKey: 'serviceId', otherKey: 'branchId', as: 'branches' });
Branch.belongsToMany(ClinicServiceItem, { through: ServiceBranch, foreignKey: 'branchId', otherKey: 'serviceId', as: 'services' });
ServiceBranch.belongsTo(ClinicServiceItem, { foreignKey: 'serviceId', as: 'service' });
ServiceBranch.belongsTo(Branch, { foreignKey: 'branchId', as: 'branch' });
Clinic.hasMany(ClinicPackage, { foreignKey: 'clinicId', as: 'packages' });
ClinicPackage.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });
ClinicPackage.belongsToMany(Branch, { through: PackageBranch, foreignKey: 'packageId', otherKey: 'branchId', as: 'branches' });
Branch.belongsToMany(ClinicPackage, { through: PackageBranch, foreignKey: 'branchId', otherKey: 'packageId', as: 'packages' });
ClinicPackage.belongsToMany(ClinicServiceItem, { through: PackageService, foreignKey: 'packageId', otherKey: 'serviceId', as: 'services' });
ClinicServiceItem.belongsToMany(ClinicPackage, { through: PackageService, foreignKey: 'serviceId', otherKey: 'packageId', as: 'packages' });
PackageBranch.belongsTo(ClinicPackage, { foreignKey: 'packageId', as: 'package' });
PackageBranch.belongsTo(Branch, { foreignKey: 'branchId', as: 'branch' });
PackageService.belongsTo(ClinicPackage, { foreignKey: 'packageId', as: 'package' });
PackageService.belongsTo(ClinicServiceItem, { foreignKey: 'serviceId', as: 'service' });
User.hasMany(Branch, { foreignKey: 'managerUserId', as: 'managedBranches' });
Branch.hasMany(BranchWorkingHour, { foreignKey: 'branchId', as: 'workingHours' });
BranchWorkingHour.belongsTo(Branch, { foreignKey: 'branchId', as: 'branch' });
Branch.hasMany(BranchHoliday, { foreignKey: 'branchId', as: 'holidays' });
BranchHoliday.belongsTo(Branch, { foreignKey: 'branchId', as: 'branch' });
Branch.hasMany(BranchManagerAssignment, { foreignKey: 'branchId', as: 'managerHistory' });
BranchManagerAssignment.belongsTo(Branch, { foreignKey: 'branchId', as: 'branch' });
BranchManagerAssignment.belongsTo(User, { foreignKey: 'userId', as: 'manager' });
BranchManagerAssignment.belongsTo(User, { foreignKey: 'assignedBy', as: 'assigner' });

// Role <-> Permission through RolePermission
Role.belongsToMany(Permission, { through: RolePermission, foreignKey: 'roleId', otherKey: 'permissionId', as: 'permissions' });
Permission.belongsToMany(Role, { through: RolePermission, foreignKey: 'permissionId', otherKey: 'roleId', as: 'roles' });

// Roles owned by a clinic (custom roles)
Clinic.hasMany(Role, { foreignKey: 'clinicId', as: 'roles' });
Role.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });

// Invitations
Clinic.hasMany(Invitation, { foreignKey: 'clinicId', as: 'invitations' });
Invitation.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });
User.hasMany(Invitation, { foreignKey: 'invitedBy', as: 'sentInvitations' });
Invitation.belongsTo(User, { foreignKey: 'invitedBy', as: 'inviter' });
User.hasMany(Invitation, { foreignKey: 'userId', as: 'receivedInvitations' });
Invitation.belongsTo(User, { foreignKey: 'userId', as: 'invitee' });
Invitation.belongsTo(Role, { foreignKey: 'roleId', as: 'role' });

// Audit logs
User.hasMany(AuditLog, { foreignKey: 'userId', as: 'auditLogs' });
AuditLog.belongsTo(User, { foreignKey: 'userId', as: 'user' });
Clinic.hasMany(AuditLog, { foreignKey: 'clinicId', as: 'auditLogs' });
AuditLog.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });

// Branch assignments
User.hasMany(UserBranch, { foreignKey: 'userId', as: 'userBranches' });
UserBranch.belongsTo(User, { foreignKey: 'userId', as: 'user' });
Branch.hasMany(UserBranch, { foreignKey: 'branchId', as: 'userBranches' });
UserBranch.belongsTo(Branch, { foreignKey: 'branchId', as: 'branch' });

// OTP / reset tokens
User.hasMany(OTPVerification, { foreignKey: 'userId', as: 'otpVerifications' });
OTPVerification.belongsTo(User, { foreignKey: 'userId', as: 'user' });
User.hasMany(PasswordResetToken, { foreignKey: 'userId', as: 'passwordResetTokens' });
PasswordResetToken.belongsTo(User, { foreignKey: 'userId', as: 'user' });

// Platform roles (super_admin, patient) and patient profile
User.hasMany(UserPlatformRole, { foreignKey: 'userId', as: 'platformRoles' });
UserPlatformRole.belongsTo(User, { foreignKey: 'userId', as: 'user' });
UserPlatformRole.belongsTo(Role, { foreignKey: 'roleId', as: 'role' });
User.hasOne(PatientProfile, { foreignKey: 'userId', as: 'patientProfile' });
PatientProfile.belongsTo(User, { foreignKey: 'userId', as: 'user' });

// One approval record is created with each clinic registration.
Clinic.hasOne(ClinicApprovalRequest, { foreignKey: 'clinicId', as: 'approvalRequest' });
ClinicApprovalRequest.belongsTo(Clinic, { foreignKey: 'clinicId', as: 'clinic' });
ClinicApprovalRequest.belongsTo(User, { foreignKey: 'reviewedBy', as: 'reviewer' });
User.hasMany(ClinicApprovalRequest, { foreignKey: 'reviewedBy', as: 'reviewedClinicRequests' });

module.exports = {
  sequelize,
  User,
  Clinic,
  ClinicWorkingHour,
  ClinicHoliday,
  Branch,
  BranchWorkingHour,
  BranchHoliday,
  BranchManagerAssignment,
  Role,
  Permission,
  ClinicMembership,
  RolePermission,
  UserBranch,
  Invitation,
  OTPVerification,
  PasswordResetToken,
  AuditLog,
  UserPlatformRole,
  PatientProfile,
  ClinicApprovalRequest,
  DoctorProfile,
  DoctorBranchSetting,
  DoctorSchedule,
  DoctorLeave,
  BillingSetting,
  ClinicServiceItem,
  ServiceBranch,
  ClinicPackage,
  PackageBranch,
  PackageService,
  MediaAsset,
  ClinicPatient,
  ClinicAppointment,
  ClinicQueueEntry,
  ClinicCategory,
  ClinicSpeciality,
  SubscriptionPlan,
  PlatformModule,
  SubscriptionPlanModule,
  ClinicSubscription,
  SubscriptionEvent,
  SubscriptionPayment,
  SubscriptionInvoice,
  ClinicInvoice,
  ClinicInvoicePayment,
  ClinicConsultation,
  ClinicPrescription,
  ClinicVital,
  ClinicTriageRecord,
  PatientMedicalDocument,
  SupportTicket,
  SupportTicketReply,
  ClinicLabTest,
  ClinicLabOrder,
  ClinicLabOrderItem,
  ClinicLabSample,
  ClinicLabResult,
  ClinicLabReport,
  ClinicLabEvent,
};

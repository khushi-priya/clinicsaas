'use strict';
module.exports = {
  async up(q,S) {
    await q.createTable('patient_medical_documents', {
      id:{type:S.INTEGER,primaryKey:true,autoIncrement:true,allowNull:false},clinicId:{type:S.INTEGER,allowNull:false,references:{model:'clinics',key:'id'},onUpdate:'CASCADE',onDelete:'CASCADE'},branchId:{type:S.INTEGER,allowNull:false},patientId:{type:S.INTEGER,allowNull:false,references:{model:'clinic_patients',key:'id'},onUpdate:'CASCADE',onDelete:'RESTRICT'},consultationId:{type:S.INTEGER,allowNull:true,references:{model:'clinic_consultations',key:'id'},onUpdate:'CASCADE',onDelete:'SET NULL'},uploadedBy:{type:S.INTEGER,allowNull:false,references:{model:'users',key:'id'},onUpdate:'CASCADE',onDelete:'RESTRICT'},category:{type:S.ENUM('medical_history','lab_report','imaging','referral','insurance','other'),allowNull:false,defaultValue:'other'},originalFilename:{type:S.STRING(255),allowNull:false},storageKey:{type:S.STRING(80),allowNull:false,unique:true},mimeType:{type:S.STRING(40),allowNull:false},bytes:{type:S.INTEGER,allowNull:false},patientVisible:{type:S.BOOLEAN,allowNull:false,defaultValue:false},status:{type:S.ENUM('active','deleted'),allowNull:false,defaultValue:'active'},createdAt:{type:S.DATE,allowNull:false,defaultValue:S.literal('CURRENT_TIMESTAMP')},updatedAt:{type:S.DATE,allowNull:false,defaultValue:S.literal('CURRENT_TIMESTAMP')}
    },{charset:'utf8mb4',collate:'utf8mb4_unicode_ci'});
    await q.addConstraint('patient_medical_documents',{type:'foreign key',name:'patient_medical_document_branch_clinic_fk',fields:['branchId','clinicId'],references:{table:'branches',fields:['id','clinicId']},onUpdate:'CASCADE',onDelete:'RESTRICT'});
    await q.addIndex('patient_medical_documents',['clinicId','branchId','patientId','status'],{name:'medical_document_clinic_patient_scope'});
    await q.addIndex('patient_medical_documents',['patientId','patientVisible','status'],{name:'medical_document_patient_portal'});
  },
  async down(q) { await q.dropTable('patient_medical_documents'); },
};

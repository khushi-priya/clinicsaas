'use strict';

module.exports = {
  async up(q, S) {
    await q.addColumn('clinic_patients', 'allergies', { type: S.JSON, allowNull: true });
    await q.addColumn('clinic_patients', 'existingConditions', { type: S.JSON, allowNull: true });
    await q.addColumn('clinic_patients', 'currentMedications', { type: S.JSON, allowNull: true });
    await q.addColumn('clinic_patients', 'surgicalHistory', { type: S.TEXT, allowNull: true });
    await q.addColumn('clinic_patients', 'familyHistory', { type: S.TEXT, allowNull: true });

    await q.createTable('clinic_consultations', {
      id:{type:S.INTEGER,primaryKey:true,autoIncrement:true,allowNull:false}, clinicId:{type:S.INTEGER,allowNull:false,references:{model:'clinics',key:'id'},onUpdate:'CASCADE',onDelete:'CASCADE'}, branchId:{type:S.INTEGER,allowNull:false}, appointmentId:{type:S.INTEGER,allowNull:false,references:{model:'clinic_appointments',key:'id'},onUpdate:'CASCADE',onDelete:'RESTRICT'}, patientId:{type:S.INTEGER,allowNull:false,references:{model:'clinic_patients',key:'id'},onUpdate:'CASCADE',onDelete:'RESTRICT'}, doctorMembershipId:{type:S.INTEGER,allowNull:false,references:{model:'clinic_memberships',key:'id'},onUpdate:'CASCADE',onDelete:'RESTRICT'}, status:{type:S.ENUM('draft','finalized'),allowNull:false,defaultValue:'draft'}, speciality:{type:S.STRING(100),allowNull:true}, templateKey:{type:S.STRING(80),allowNull:false,defaultValue:'general_medicine'}, templateVersion:{type:S.INTEGER,allowNull:false,defaultValue:1}, templateData:{type:S.JSON,allowNull:false}, chiefComplaints:{type:S.TEXT,allowNull:true}, symptoms:{type:S.JSON,allowNull:true}, examinationFindings:{type:S.TEXT,allowNull:true}, diagnoses:{type:S.JSON,allowNull:true}, treatmentPlan:{type:S.TEXT,allowNull:true}, doctorObservations:{type:S.TEXT,allowNull:true}, followUpDate:{type:S.DATEONLY,allowNull:true}, followUpRecommendations:{type:S.TEXT,allowNull:true}, finalizedAt:{type:S.DATE,allowNull:true}, createdBy:{type:S.INTEGER,allowNull:false,references:{model:'users',key:'id'},onUpdate:'CASCADE',onDelete:'RESTRICT'}, createdAt:{type:S.DATE,allowNull:false,defaultValue:S.literal('CURRENT_TIMESTAMP')},updatedAt:{type:S.DATE,allowNull:false,defaultValue:S.literal('CURRENT_TIMESTAMP')}
    }, {charset:'utf8mb4',collate:'utf8mb4_unicode_ci'});
    await q.addIndex('clinic_consultations',['clinicId','appointmentId'],{unique:true,name:'clinic_consultation_appointment_unique'});
    await q.addIndex('clinic_consultations',['clinicId','branchId','patientId','createdAt'],{name:'clinic_consultation_patient_history'});
    await q.addConstraint('clinic_consultations',{type:'foreign key',name:'clinic_consultation_branch_clinic_fk',fields:['branchId','clinicId'],references:{table:'branches',fields:['id','clinicId']},onUpdate:'CASCADE',onDelete:'RESTRICT'});

    await q.createTable('clinic_vitals', {
      id:{type:S.INTEGER,primaryKey:true,autoIncrement:true,allowNull:false},clinicId:{type:S.INTEGER,allowNull:false,references:{model:'clinics',key:'id'},onUpdate:'CASCADE',onDelete:'CASCADE'},branchId:{type:S.INTEGER,allowNull:false},patientId:{type:S.INTEGER,allowNull:false,references:{model:'clinic_patients',key:'id'},onUpdate:'CASCADE',onDelete:'RESTRICT'},appointmentId:{type:S.INTEGER,allowNull:true,references:{model:'clinic_appointments',key:'id'},onUpdate:'CASCADE',onDelete:'SET NULL'},consultationId:{type:S.INTEGER,allowNull:true,references:{model:'clinic_consultations',key:'id'},onUpdate:'CASCADE',onDelete:'SET NULL'},recordedBy:{type:S.INTEGER,allowNull:false,references:{model:'users',key:'id'},onUpdate:'CASCADE',onDelete:'RESTRICT'},systolicBloodPressure:{type:S.SMALLINT,allowNull:true},diastolicBloodPressure:{type:S.SMALLINT,allowNull:true},heartRate:{type:S.SMALLINT,allowNull:true},respiratoryRate:{type:S.SMALLINT,allowNull:true},temperatureCelsius:{type:S.DECIMAL(4,1),allowNull:true},oxygenSaturation:{type:S.DECIMAL(5,2),allowNull:true},weightKg:{type:S.DECIMAL(6,2),allowNull:true},heightCm:{type:S.DECIMAL(6,2),allowNull:true},painScore:{type:S.TINYINT,allowNull:true},notes:{type:S.STRING(1000),allowNull:true},recordedAt:{type:S.DATE,allowNull:false},createdAt:{type:S.DATE,allowNull:false,defaultValue:S.literal('CURRENT_TIMESTAMP')},updatedAt:{type:S.DATE,allowNull:false,defaultValue:S.literal('CURRENT_TIMESTAMP')}
    }, {charset:'utf8mb4',collate:'utf8mb4_unicode_ci'});
    await q.addIndex('clinic_vitals',['clinicId','patientId','recordedAt'],{name:'clinic_vitals_patient_history'});
    await q.addConstraint('clinic_vitals',{type:'foreign key',name:'clinic_vitals_branch_clinic_fk',fields:['branchId','clinicId'],references:{table:'branches',fields:['id','clinicId']},onUpdate:'CASCADE',onDelete:'RESTRICT'});
  },
  async down(q) {
    await q.dropTable('clinic_vitals'); await q.dropTable('clinic_consultations');
    await q.removeColumn('clinic_patients','familyHistory'); await q.removeColumn('clinic_patients','surgicalHistory'); await q.removeColumn('clinic_patients','currentMedications'); await q.removeColumn('clinic_patients','existingConditions'); await q.removeColumn('clinic_patients','allergies');
  },
};

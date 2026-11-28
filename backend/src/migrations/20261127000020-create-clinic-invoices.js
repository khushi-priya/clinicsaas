'use strict';
module.exports = {
  async up(q, S) {
    await q.createTable('clinic_invoices', {
      id:{type:S.INTEGER,primaryKey:true,autoIncrement:true,allowNull:false}, clinicId:{type:S.INTEGER,allowNull:false,references:{model:'clinics',key:'id'},onDelete:'CASCADE',onUpdate:'CASCADE'}, branchId:{type:S.INTEGER,allowNull:true}, patientId:{type:S.INTEGER,allowNull:false,references:{model:'clinic_patients',key:'id'},onDelete:'RESTRICT',onUpdate:'CASCADE'}, invoiceNumber:{type:S.STRING(40),allowNull:false}, status:{type:S.ENUM('unpaid','partial','paid','void'),allowNull:false,defaultValue:'unpaid'}, items:{type:S.JSON,allowNull:false}, subtotal:{type:S.DECIMAL(12,2),allowNull:false}, discountAmount:{type:S.DECIMAL(12,2),allowNull:false}, taxAmount:{type:S.DECIMAL(12,2),allowNull:false}, total:{type:S.DECIMAL(12,2),allowNull:false}, paidAmount:{type:S.DECIMAL(12,2),allowNull:false,defaultValue:0}, dueDate:{type:S.DATEONLY,allowNull:true}, notes:{type:S.TEXT,allowNull:true}, createdBy:{type:S.INTEGER,allowNull:false,references:{model:'users',key:'id'},onDelete:'RESTRICT',onUpdate:'CASCADE'}, createdAt:{type:S.DATE,allowNull:false,defaultValue:S.literal('CURRENT_TIMESTAMP')}, updatedAt:{type:S.DATE,allowNull:false,defaultValue:S.literal('CURRENT_TIMESTAMP')}
    }, {charset:'utf8mb4',collate:'utf8mb4_unicode_ci'});
    await q.addIndex('clinic_invoices',['clinicId','invoiceNumber'],{unique:true,name:'clinic_invoice_number_unique'});
    await q.addIndex('clinic_invoices',['clinicId','branchId','createdAt'],{name:'clinic_invoice_scope_date'});
    await q.addConstraint('clinic_invoices',{type:'foreign key',name:'clinic_invoice_branch_clinic_fk',fields:['branchId','clinicId'],references:{table:'branches',fields:['id','clinicId']},onUpdate:'CASCADE',onDelete:'RESTRICT'});
    await q.createTable('clinic_invoice_payments', {
      id:{type:S.INTEGER,primaryKey:true,autoIncrement:true,allowNull:false},clinicId:{type:S.INTEGER,allowNull:false,references:{model:'clinics',key:'id'},onDelete:'CASCADE',onUpdate:'CASCADE'},branchId:{type:S.INTEGER,allowNull:true},invoiceId:{type:S.INTEGER,allowNull:false,references:{model:'clinic_invoices',key:'id'},onDelete:'RESTRICT',onUpdate:'CASCADE'},amount:{type:S.DECIMAL(12,2),allowNull:false},method:{type:S.ENUM('cash','bank_transfer','card','upi','other'),allowNull:false},reference:{type:S.STRING(120),allowNull:true},receivedAt:{type:S.DATE,allowNull:false},recordedBy:{type:S.INTEGER,allowNull:false,references:{model:'users',key:'id'},onDelete:'RESTRICT',onUpdate:'CASCADE'},createdAt:{type:S.DATE,allowNull:false,defaultValue:S.literal('CURRENT_TIMESTAMP')},updatedAt:{type:S.DATE,allowNull:false,defaultValue:S.literal('CURRENT_TIMESTAMP')}
    }, {charset:'utf8mb4',collate:'utf8mb4_unicode_ci'});
    await q.addConstraint('clinic_invoice_payments',{type:'foreign key',name:'clinic_invoice_payment_branch_clinic_fk',fields:['branchId','clinicId'],references:{table:'branches',fields:['id','clinicId']},onUpdate:'CASCADE',onDelete:'RESTRICT'});
    await q.addIndex('clinic_invoice_payments',['clinicId','invoiceId'],{name:'clinic_invoice_payment_scope'});
  },
  async down(q) { await q.dropTable('clinic_invoice_payments'); await q.dropTable('clinic_invoices'); },
};

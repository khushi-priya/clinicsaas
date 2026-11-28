'use strict';
module.exports = {
  async up(q, S) {
    await q.addColumn('clinic_patients','userId',{type:S.INTEGER,allowNull:true,references:{model:'users',key:'id'},onUpdate:'CASCADE',onDelete:'SET NULL'});
    await q.addIndex('clinic_patients',['clinicId','userId'],{unique:true,name:'clinic_patient_portal_link_unique'});
    for (const [name,type] of [['address',S.STRING(255)],['city',S.STRING(100)],['state',S.STRING(100)],['postalCode',S.STRING(20)],['emergencyContactName',S.STRING(150)],['emergencyContactPhone',S.STRING(30)]]) await q.addColumn('patient_profiles',name,{type,allowNull:true});
    await q.addColumn('clinic_consultations','shareWithPatient',{type:S.BOOLEAN,allowNull:false,defaultValue:false});
  },
  async down(q) {
    await q.removeColumn('clinic_consultations','shareWithPatient');
    for (const name of ['emergencyContactPhone','emergencyContactName','postalCode','state','city','address']) await q.removeColumn('patient_profiles',name);
    await q.removeIndex('clinic_patients','clinic_patient_portal_link_unique'); await q.removeColumn('clinic_patients','userId');
  },
};

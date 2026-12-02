'use strict';

const categories = ['medical_history','lab_report','blood_test','imaging','xray','mri','ct_scan','ultrasound','ecg','prescription','consultation','discharge_summary','referral','consent','insurance','administrative','external_record','other'];
const statuses = ['uploaded','under_review','finalized','released','archived'];

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('patient_medical_documents', 'documentTitle', { type: Sequelize.STRING(180), allowNull: true });
    await queryInterface.addColumn('patient_medical_documents', 'description', { type: Sequelize.STRING(1000), allowNull: true });
    await queryInterface.addColumn('patient_medical_documents', 'documentDate', { type: Sequelize.DATEONLY, allowNull: true });
    await queryInterface.addColumn('patient_medical_documents', 'relatedEntityType', { type: Sequelize.STRING(40), allowNull: true });
    await queryInterface.addColumn('patient_medical_documents', 'relatedEntityId', { type: Sequelize.INTEGER, allowNull: true });
    await queryInterface.addColumn('patient_medical_documents', 'versionNumber', { type: Sequelize.INTEGER, allowNull: false, defaultValue: 1 });
    await queryInterface.addColumn('patient_medical_documents', 'checksumSha256', { type: Sequelize.STRING(64), allowNull: true });
    await queryInterface.addColumn('patient_medical_documents', 'archivedAt', { type: Sequelize.DATE, allowNull: true });
    await queryInterface.addColumn('patient_medical_documents', 'finalizedAt', { type: Sequelize.DATE, allowNull: true });
    await queryInterface.changeColumn('patient_medical_documents', 'status', { type: Sequelize.ENUM('active','deleted',...statuses), allowNull: false, defaultValue: 'uploaded' });
    await queryInterface.sequelize.query("UPDATE patient_medical_documents SET documentTitle = LEFT(originalFilename, 180), finalizedAt = CASE WHEN status = 'active' AND patientVisible = 1 THEN CURRENT_TIMESTAMP ELSE NULL END, status = CASE WHEN status = 'deleted' THEN 'archived' WHEN status = 'active' AND patientVisible = 1 THEN 'released' ELSE 'uploaded' END");
    await queryInterface.changeColumn('patient_medical_documents', 'documentTitle', { type: Sequelize.STRING(180), allowNull: false });
    await queryInterface.changeColumn('patient_medical_documents', 'category', { type: Sequelize.ENUM(...categories), allowNull: false, defaultValue: 'other' });
    await queryInterface.changeColumn('patient_medical_documents', 'status', { type: Sequelize.ENUM(...statuses), allowNull: false, defaultValue: 'uploaded' });
    await queryInterface.addIndex('patient_medical_documents', ['clinicId','category','documentDate'], { name: 'medical_document_clinic_category_date' });
    await queryInterface.addIndex('patient_medical_documents', ['clinicId','relatedEntityType','relatedEntityId'], { name: 'medical_document_related_entity' });
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn('patient_medical_documents', 'status', { type: Sequelize.ENUM(...statuses,'active','deleted'), allowNull: false, defaultValue: 'active' });
    await queryInterface.sequelize.query("UPDATE patient_medical_documents SET status = CASE WHEN status = 'archived' THEN 'deleted' ELSE 'active' END, category = CASE WHEN category IN ('medical_history','lab_report','imaging','referral','insurance','other') THEN category ELSE 'other' END");
    await queryInterface.changeColumn('patient_medical_documents', 'category', { type: Sequelize.ENUM('medical_history','lab_report','imaging','referral','insurance','other'), allowNull: false, defaultValue: 'other' });
    await queryInterface.changeColumn('patient_medical_documents', 'status', { type: Sequelize.ENUM('active','deleted'), allowNull: false, defaultValue: 'active' });
    await queryInterface.removeIndex('patient_medical_documents', 'medical_document_related_entity');
    await queryInterface.removeIndex('patient_medical_documents', 'medical_document_clinic_category_date');
    for (const column of ['finalizedAt','archivedAt','checksumSha256','versionNumber','relatedEntityId','relatedEntityType','documentDate','description','documentTitle']) await queryInterface.removeColumn('patient_medical_documents', column);
  },
};

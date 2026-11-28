'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('billing_settings', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      clinicId: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'clinics', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE' },
      branchId: { type: Sequelize.INTEGER, allowNull: true },
      invoicePrefix: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'INV' },
      nextInvoiceNumber: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 1 },
      taxPercent: { type: Sequelize.DECIMAL(5, 2), allowNull: false, defaultValue: 0 },
      discountPercent: { type: Sequelize.DECIMAL(5, 2), allowNull: false, defaultValue: 0 },
      paymentMethods: { type: Sequelize.JSON, allowNull: false },
      invoiceFooter: { type: Sequelize.TEXT, allowNull: true },
      paymentTermsDays: { type: Sequelize.SMALLINT, allowNull: true },
      includeClinicDetails: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    }, { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' });
    await queryInterface.addIndex('billing_settings', ['clinicId', 'branchId'], { unique: true, name: 'billing_settings_scope_unique' });
    await queryInterface.addConstraint('billing_settings', { type: 'foreign key', name: 'billing_settings_branch_clinic_fk', fields: ['branchId', 'clinicId'], references: { table: 'branches', fields: ['id', 'clinicId'] }, onUpdate: 'CASCADE', onDelete: 'CASCADE' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('billing_settings');
  },
};

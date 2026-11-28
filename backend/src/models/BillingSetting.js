'use strict';

module.exports = (sequelize, DataTypes) => sequelize.define('BillingSetting', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  clinicId: { type: DataTypes.INTEGER, allowNull: false },
  branchId: { type: DataTypes.INTEGER, allowNull: true },
  invoicePrefix: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'INV' },
  nextInvoiceNumber: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
  taxPercent: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0 },
  discountPercent: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0 },
  paymentMethods: { type: DataTypes.JSON, allowNull: false, defaultValue: [] },
  invoiceFooter: { type: DataTypes.TEXT, allowNull: true },
  paymentTermsDays: { type: DataTypes.SMALLINT, allowNull: true },
  includeClinicDetails: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
}, { tableName: 'billing_settings', timestamps: true });

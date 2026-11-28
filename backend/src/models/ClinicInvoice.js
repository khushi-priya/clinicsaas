'use strict';
module.exports = (sequelize, DataTypes) => sequelize.define('ClinicInvoice', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  clinicId: { type: DataTypes.INTEGER, allowNull: false }, branchId: { type: DataTypes.INTEGER, allowNull: true }, patientId: { type: DataTypes.INTEGER, allowNull: false },
  invoiceNumber: { type: DataTypes.STRING(40), allowNull: false }, status: { type: DataTypes.ENUM('unpaid', 'partial', 'paid', 'void'), allowNull: false, defaultValue: 'unpaid' },
  items: { type: DataTypes.JSON, allowNull: false }, subtotal: { type: DataTypes.DECIMAL(12,2), allowNull: false }, discountAmount: { type: DataTypes.DECIMAL(12,2), allowNull: false }, taxAmount: { type: DataTypes.DECIMAL(12,2), allowNull: false }, total: { type: DataTypes.DECIMAL(12,2), allowNull: false }, paidAmount: { type: DataTypes.DECIMAL(12,2), allowNull: false, defaultValue: 0 }, dueDate: { type: DataTypes.DATEONLY, allowNull: true }, notes: { type: DataTypes.TEXT, allowNull: true }, createdBy: { type: DataTypes.INTEGER, allowNull: false },
}, { tableName: 'clinic_invoices', timestamps: true, indexes: [{ unique: true, fields: ['clinicId', 'invoiceNumber'] }] });

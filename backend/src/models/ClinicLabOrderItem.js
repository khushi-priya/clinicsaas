'use strict';
module.exports = (sequelize, DataTypes) => sequelize.define('ClinicLabOrderItem', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true }, clinicId: { type: DataTypes.INTEGER, allowNull: false }, orderId: { type: DataTypes.INTEGER, allowNull: false }, testId: { type: DataTypes.INTEGER, allowNull: false }, status: { type: DataTypes.ENUM('ordered','sample_pending','sample_collected','processing','completed','awaiting_review','finalized','rejected','recollection_required','cancelled'), allowNull: false, defaultValue: 'ordered' },
}, { tableName: 'clinic_lab_order_items', timestamps: true, indexes: [{ fields: ['clinicId','status'] }] });

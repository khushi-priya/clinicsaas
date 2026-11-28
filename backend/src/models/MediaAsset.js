'use strict';

module.exports = (sequelize, DataTypes) => sequelize.define('MediaAsset', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  clinicId: { type: DataTypes.INTEGER, allowNull: false },
  purpose: { type: DataTypes.STRING(40), allowNull: false },
  relatedEntityId: { type: DataTypes.INTEGER, allowNull: true },
  publicId: { type: DataTypes.STRING(255), allowNull: false, unique: true },
  storedFilename: { type: DataTypes.STRING(255), allowNull: true },
  secureUrl: { type: DataTypes.STRING(1000), allowNull: false },
  originalFilename: { type: DataTypes.STRING(255), allowNull: true },
  mimeType: { type: DataTypes.STRING(40), allowNull: true },
  resourceType: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'image' },
  format: { type: DataTypes.STRING(12), allowNull: false },
  width: { type: DataTypes.INTEGER, allowNull: true },
  height: { type: DataTypes.INTEGER, allowNull: true },
  bytes: { type: DataTypes.INTEGER, allowNull: true },
  uploadedBy: { type: DataTypes.INTEGER, allowNull: false },
}, { tableName: 'media_assets', timestamps: true });

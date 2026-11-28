'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('media_assets', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      clinicId: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'clinics', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE' },
      purpose: { type: Sequelize.STRING(40), allowNull: false },
      publicId: { type: Sequelize.STRING(255), allowNull: false, unique: true },
      secureUrl: { type: Sequelize.STRING(1000), allowNull: false },
      resourceType: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'image' },
      format: { type: Sequelize.STRING(12), allowNull: false },
      width: { type: Sequelize.INTEGER, allowNull: true },
      height: { type: Sequelize.INTEGER, allowNull: true },
      bytes: { type: Sequelize.INTEGER, allowNull: true },
      uploadedBy: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'users', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'RESTRICT' },
      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    });
    await queryInterface.addIndex('media_assets', ['clinicId', 'purpose']);
  },
  async down(queryInterface) { await queryInterface.dropTable('media_assets'); },
};

'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('clinic_services', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      clinicId: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'clinics', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE' },
      name: { type: Sequelize.STRING(150), allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: true },
      category: { type: Sequelize.STRING(100), allowNull: true },
      price: { type: Sequelize.DECIMAL(10, 2), allowNull: false },
      specialities: { type: Sequelize.JSON, allowNull: false },
      status: { type: Sequelize.ENUM('active', 'inactive'), allowNull: false, defaultValue: 'active' },
      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    }, { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' });
    await queryInterface.addIndex('clinic_services', ['clinicId', 'name'], { unique: true, name: 'clinic_service_name_unique' });
    await queryInterface.addIndex('clinic_services', ['id', 'clinicId'], { unique: true, name: 'clinic_service_id_clinic_unique' });

    await queryInterface.createTable('clinic_service_branches', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      clinicId: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'clinics', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE' },
      serviceId: { type: Sequelize.INTEGER, allowNull: false },
      branchId: { type: Sequelize.INTEGER, allowNull: false },
      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    }, { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' });
    await queryInterface.addIndex('clinic_service_branches', ['serviceId', 'branchId'], { unique: true, name: 'clinic_service_branch_unique' });
    await queryInterface.addConstraint('clinic_service_branches', { type: 'foreign key', name: 'clinic_service_branch_service_fk', fields: ['serviceId', 'clinicId'], references: { table: 'clinic_services', fields: ['id', 'clinicId'] }, onUpdate: 'CASCADE', onDelete: 'CASCADE' });
    await queryInterface.addConstraint('clinic_service_branches', { type: 'foreign key', name: 'clinic_service_branch_branch_fk', fields: ['branchId', 'clinicId'], references: { table: 'branches', fields: ['id', 'clinicId'] }, onUpdate: 'CASCADE', onDelete: 'CASCADE' });

    await queryInterface.createTable('clinic_packages', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      clinicId: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'clinics', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE' },
      name: { type: Sequelize.STRING(150), allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: true },
      price: { type: Sequelize.DECIMAL(10, 2), allowNull: false },
      validityDays: { type: Sequelize.INTEGER, allowNull: false },
      usageLimit: { type: Sequelize.INTEGER, allowNull: true },
      status: { type: Sequelize.ENUM('active', 'inactive'), allowNull: false, defaultValue: 'active' },
      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    }, { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' });
    await queryInterface.addIndex('clinic_packages', ['clinicId', 'name'], { unique: true, name: 'clinic_package_name_unique' });
    await queryInterface.addIndex('clinic_packages', ['id', 'clinicId'], { unique: true, name: 'clinic_package_id_clinic_unique' });

    await queryInterface.createTable('clinic_package_branches', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      clinicId: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'clinics', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE' },
      packageId: { type: Sequelize.INTEGER, allowNull: false },
      branchId: { type: Sequelize.INTEGER, allowNull: false },
      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    }, { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' });
    await queryInterface.addIndex('clinic_package_branches', ['packageId', 'branchId'], { unique: true, name: 'clinic_package_branch_unique' });
    await queryInterface.addConstraint('clinic_package_branches', { type: 'foreign key', name: 'clinic_package_branch_package_fk', fields: ['packageId', 'clinicId'], references: { table: 'clinic_packages', fields: ['id', 'clinicId'] }, onUpdate: 'CASCADE', onDelete: 'CASCADE' });
    await queryInterface.addConstraint('clinic_package_branches', { type: 'foreign key', name: 'clinic_package_branch_branch_fk', fields: ['branchId', 'clinicId'], references: { table: 'branches', fields: ['id', 'clinicId'] }, onUpdate: 'CASCADE', onDelete: 'CASCADE' });

    await queryInterface.createTable('clinic_package_services', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      clinicId: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'clinics', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE' },
      packageId: { type: Sequelize.INTEGER, allowNull: false },
      serviceId: { type: Sequelize.INTEGER, allowNull: false },
      quantity: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 1 },
      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    }, { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' });
    await queryInterface.addIndex('clinic_package_services', ['packageId', 'serviceId'], { unique: true, name: 'clinic_package_service_unique' });
    await queryInterface.addConstraint('clinic_package_services', { type: 'foreign key', name: 'clinic_package_service_package_fk', fields: ['packageId', 'clinicId'], references: { table: 'clinic_packages', fields: ['id', 'clinicId'] }, onUpdate: 'CASCADE', onDelete: 'CASCADE' });
    await queryInterface.addConstraint('clinic_package_services', { type: 'foreign key', name: 'clinic_package_service_service_fk', fields: ['serviceId', 'clinicId'], references: { table: 'clinic_services', fields: ['id', 'clinicId'] }, onUpdate: 'CASCADE', onDelete: 'CASCADE' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('clinic_package_services');
    await queryInterface.dropTable('clinic_package_branches');
    await queryInterface.dropTable('clinic_packages');
    await queryInterface.dropTable('clinic_service_branches');
    await queryInterface.dropTable('clinic_services');
  },
};

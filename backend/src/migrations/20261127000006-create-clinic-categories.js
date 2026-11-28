'use strict';

const INITIAL_CATEGORIES = [
  ['General Physician', 'general-physician', 'Stethoscope'],
  ['Dental Clinic', 'dental-clinic', 'Smile'],
  ['Eye Clinic', 'eye-clinic', 'Eye'],
  ['Physiotherapy', 'physiotherapy', 'Activity'],
  ['Dermatology', 'dermatology', 'ScanFace'],
  ['Gynaecology', 'gynaecology', 'HeartPulse'],
  ['Paediatrics', 'paediatrics', 'Baby'],
  ['Diagnostic Centre', 'diagnostic-centre', 'Microscope'],
  ['Multispeciality Clinic', 'multispeciality-clinic', 'Hospital'],
  ['Small Hospital', 'small-hospital', 'Building2'],
];

const normalize = (value) => String(value || '').trim().toLocaleLowerCase();
const codeFor = (value) => String(value || '').trim().toLocaleLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 120) || 'clinic-speciality';

module.exports = {
  async up(queryInterface, Sequelize) {
    const { DataTypes } = Sequelize;
    const now = new Date();
    await queryInterface.createTable('clinic_categories', {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      name: { type: DataTypes.STRING(120), allowNull: false },
      code: { type: DataTypes.STRING(140), allowNull: false },
      description: { type: DataTypes.TEXT, allowNull: true },
      icon: { type: DataTypes.STRING(80), allowNull: true },
      status: { type: DataTypes.ENUM('active', 'inactive'), allowNull: false, defaultValue: 'active' },
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    }, { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' });
    await queryInterface.addIndex('clinic_categories', ['code'], { unique: true, name: 'clinic_categories_code_unique' });
    await queryInterface.addIndex('clinic_categories', ['status', 'name'], { name: 'clinic_categories_status_name_idx' });

    await queryInterface.createTable('clinic_specialities', {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      clinicId: { type: DataTypes.INTEGER, allowNull: false, references: { model: 'clinics', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE' },
      categoryId: { type: DataTypes.INTEGER, allowNull: false, references: { model: 'clinic_categories', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'RESTRICT' },
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    }, { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' });
    await queryInterface.addIndex('clinic_specialities', ['clinicId', 'categoryId'], { unique: true, name: 'clinic_specialities_unique' });
    await queryInterface.addIndex('clinic_specialities', ['categoryId'], { name: 'clinic_specialities_category_idx' });

    const categoryRows = INITIAL_CATEGORIES.map(([name, code, icon]) => ({ name, code, icon, description: null, status: 'active', createdAt: now, updatedAt: now }));
    const existingClinics = await queryInterface.sequelize.query(
      'SELECT id, speciality, additionalSpecialities FROM clinics',
      { type: Sequelize.QueryTypes.SELECT }
    );
    const legacyNames = new Map();
    for (const clinic of existingClinics) {
      const values = [clinic.speciality];
      let additional = clinic.additionalSpecialities;
      if (typeof additional === 'string') {
        try { additional = JSON.parse(additional); } catch (_) { additional = []; }
      }
      if (Array.isArray(additional)) values.push(...additional);
      for (const value of values) {
        const name = String(value || '').trim();
        const key = normalize(name);
        if (key && !INITIAL_CATEGORIES.some(([initialName]) => normalize(initialName) === key)) legacyNames.set(key, name);
      }
    }
    const reservedCodes = new Set(categoryRows.map((row) => row.code));
    for (const name of legacyNames.values()) {
      const base = codeFor(name);
      let code = base;
      let suffix = 2;
      while (reservedCodes.has(code)) code = `${base.slice(0, 115)}-${suffix++}`;
      reservedCodes.add(code);
      categoryRows.push({ name: name.slice(0, 120), code, description: null, icon: 'Stethoscope', status: 'active', createdAt: now, updatedAt: now });
    }
    if (categoryRows.length) await queryInterface.bulkInsert('clinic_categories', categoryRows);

    const categories = await queryInterface.sequelize.query('SELECT id, name FROM clinic_categories', { type: Sequelize.QueryTypes.SELECT });
    const categoryIdByName = new Map(categories.map((category) => [normalize(category.name), category.id]));
    const links = [];
    const seen = new Set();
    for (const clinic of existingClinics) {
      const values = [clinic.speciality];
      let additional = clinic.additionalSpecialities;
      if (typeof additional === 'string') {
        try { additional = JSON.parse(additional); } catch (_) { additional = []; }
      }
      if (Array.isArray(additional)) values.push(...additional);
      for (const value of values) {
        const categoryId = categoryIdByName.get(normalize(value));
        const key = `${clinic.id}:${categoryId}`;
        if (categoryId && !seen.has(key)) {
          seen.add(key);
          links.push({ clinicId: clinic.id, categoryId, createdAt: now, updatedAt: now });
        }
      }
    }
    if (links.length) await queryInterface.bulkInsert('clinic_specialities', links);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('clinic_specialities');
    await queryInterface.dropTable('clinic_categories');
  },
};

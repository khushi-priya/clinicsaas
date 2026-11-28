'use strict';

const { Op } = require('sequelize');
const { ClinicCategory, ClinicSpeciality } = require('../models');
const audit = require('./auditService');
const { badRequest, conflict, notFound } = require('../utils/errors');
const { AUDIT } = require('../utils/constants');

const normalizeCode = (value) => String(value || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 140);
const pageParams = (q = {}) => {
  const page = Math.max(1, Number.parseInt(q.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(q.limit, 10) || 20));
  return { page, limit, offset: (page - 1) * limit };
};

async function list(query = {}) {
  const { page, limit, offset } = pageParams(query);
  const where = {};
  if (query.status && query.status !== 'all') where.status = query.status;
  if (query.search) where[Op.or] = [
    { name: { [Op.like]: `%${query.search}%` } },
    { code: { [Op.like]: `%${query.search}%` } },
  ];
  const result = await ClinicCategory.findAndCountAll({ where, order: [['name', 'ASC']], limit, offset });
  const clinicCounts = await Promise.all(result.rows.map((category) => ClinicSpeciality.count({ where: { categoryId: category.id } })));
  return {
    items: result.rows.map((category, i) => ({ ...category.toJSON(), clinicCount: clinicCounts[i] })),
    pagination: { page, limit, total: result.count, totalPages: Math.max(1, Math.ceil(result.count / limit)) },
  };
}

async function listActive() {
  return ClinicCategory.findAll({ where: { status: 'active' }, attributes: ['id', 'name', 'code', 'description', 'icon'], order: [['name', 'ASC']] });
}

async function get(id) {
  const category = await ClinicCategory.findByPk(id);
  if (!category) throw notFound('Clinic category not found');
  return { ...category.toJSON(), clinicCount: await ClinicSpeciality.count({ where: { categoryId: category.id } }) };
}

function uniqueError(error) {
  if (error.name === 'SequelizeUniqueConstraintError') throw conflict('A clinic category with this name or code already exists', { code: 'CATEGORY_DUPLICATE' });
  throw error;
}

async function create(input, req) {
  const code = normalizeCode(input.code || input.name);
  if (!code) throw badRequest('Category code must contain at least one letter or number');
  try {
    const category = await ClinicCategory.create({ ...input, code });
    await audit.log({ userId: req.user?.id, action: AUDIT.CLINIC_CATEGORY_CREATED, entityType: 'clinic_category', entityId: category.id, req, metadata: { name: category.name, code: category.code } });
    return { ...category.toJSON(), clinicCount: 0 };
  } catch (error) { uniqueError(error); }
}

async function update(id, input, req) {
  const category = await ClinicCategory.findByPk(id);
  if (!category) throw notFound('Clinic category not found');
  const values = { ...input };
  if (values.code !== undefined || (values.name && values.name !== category.name)) {
    values.code = normalizeCode(values.code || values.name);
    if (!values.code) throw badRequest('Category code must contain at least one letter or number');
  }
  try {
    await category.update(values);
    await audit.log({ userId: req.user?.id, action: AUDIT.CLINIC_CATEGORY_UPDATED, entityType: 'clinic_category', entityId: category.id, req, metadata: { name: category.name, status: category.status } });
    return get(category.id);
  } catch (error) { uniqueError(error); }
}

async function setStatus(id, status, req) {
  const category = await ClinicCategory.findByPk(id);
  if (!category) throw notFound('Clinic category not found');
  await category.update({ status });
  await audit.log({ userId: req.user?.id, action: AUDIT.CLINIC_CATEGORY_STATUS_CHANGED, entityType: 'clinic_category', entityId: category.id, req, metadata: { status } });
  return get(category.id);
}

async function remove(id, req) {
  const category = await ClinicCategory.findByPk(id);
  if (!category) throw notFound('Clinic category not found');
  const clinicCount = await ClinicSpeciality.count({ where: { categoryId: id } });
  if (clinicCount) throw conflict(`This category is assigned to ${clinicCount} clinic(s). Deactivate it instead to preserve clinic information.`, { code: 'CATEGORY_IN_USE' });
  await category.destroy();
  await audit.log({ userId: req.user?.id, action: AUDIT.CLINIC_CATEGORY_DELETED, entityType: 'clinic_category', entityId: id, req });
  return { id: Number(id), deleted: true };
}

module.exports = { list, listActive, get, create, update, setStatus, remove };

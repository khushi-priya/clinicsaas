'use strict';

const { Op } = require('sequelize');
const { sequelize, ClinicServiceItem, ServiceBranch, ClinicPackage, PackageBranch, PackageService, Branch } = require('../models');
const audit = require('./auditService');
const { badRequest, conflict, forbidden, notFound } = require('../utils/errors');
const { AUDIT } = require('../utils/constants');

function distinct(values, code, label) {
  const result = [...new Set(values)];
  if (!result.length || result.length !== values.length) throw badRequest(`${label} must contain unique values`, { code });
  return result;
}

async function validateBranches(ctx, scope, branchIds, transaction) {
  const ids = distinct(branchIds, 'INVALID_CATALOG_BRANCHES', 'Branches');
  if (!scope.allBranches && ids.some((id) => !scope.branchIds.includes(id))) throw forbidden('You cannot manage catalog availability in a branch you cannot access', { code: 'BRANCH_FORBIDDEN' });
  const rows = await Branch.findAll({ where: { id: { [Op.in]: ids }, clinicId: ctx.clinicId, status: 'active' }, attributes: ['id'], transaction });
  if (rows.length !== ids.length) throw badRequest('One or more branches are invalid', { code: 'INVALID_CATALOG_BRANCHES' });
  return ids;
}

function serializeService(row, links) {
  return {
    id: row.id, name: row.name, description: row.description, category: row.category,
    price: Number(row.price), specialities: row.specialities || [], status: row.status,
    branches: (links.get(row.id) || []).map((link) => ({ id: link.branch.id, name: link.branch.name, status: link.branch.status })),
    createdAt: row.createdAt, updatedAt: row.updatedAt,
  };
}

async function serviceBranches(ctx, rows) {
  if (!rows.length) return new Map();
  const links = await ServiceBranch.findAll({ where: { clinicId: ctx.clinicId, serviceId: { [Op.in]: rows.map((row) => row.id) } }, include: [{ model: Branch, as: 'branch', attributes: ['id', 'name', 'status'] }] });
  const result = new Map();
  links.forEach((link) => { if (link.branch) { if (!result.has(link.serviceId)) result.set(link.serviceId, []); result.get(link.serviceId).push(link); } });
  return result;
}

async function listServices(ctx, scope, query) {
  let ids = null;
  if (!scope.allBranches) {
    const links = await ServiceBranch.findAll({ where: { clinicId: ctx.clinicId, branchId: { [Op.in]: scope.branchIds } }, attributes: ['serviceId'], raw: true });
    ids = [...new Set(links.map((link) => link.serviceId))];
  }
  const where = { clinicId: ctx.clinicId };
  if (ids) where.id = { [Op.in]: ids };
  if (query.status) where.status = query.status;
  if (query.search) where.name = { [Op.like]: `%${query.search.replace(/[%_]/g, '\\$&')}%` };
  const { rows, count } = await ClinicServiceItem.findAndCountAll({ where, order: [['name', 'ASC']], limit: query.limit, offset: (query.page - 1) * query.limit });
  const allLinks = await serviceBranches(ctx, rows);
  const items = rows.map((row) => serializeService(row, allLinks));
  const visible = scope.allBranches ? items : items.map((item) => ({ ...item, branches: item.branches.filter((branch) => scope.branchIds.includes(branch.id)) }));
  return { items: visible, total: count, page: query.page, limit: query.limit };
}

async function getService(ctx, scope, id) {
  const row = await ClinicServiceItem.findOne({ where: { id, clinicId: ctx.clinicId } });
  if (!row) throw notFound('Service not found');
  const links = await serviceBranches(ctx, [row]);
  const item = serializeService(row, links);
  if (!scope.allBranches && !item.branches.some((branch) => scope.branchIds.includes(branch.id))) throw notFound('Service not found');
  return scope.allBranches ? item : { ...item, branches: item.branches.filter((branch) => scope.branchIds.includes(branch.id)) };
}

async function assertCatalogEditable(ctx, scope, Model, Link, id, foreignKey, label) {
  const item = await Model.findOne({ where: { id, clinicId: ctx.clinicId } });
  if (!item) throw notFound(`${label} not found`);
  const links = await Link.findAll({ where: { clinicId: ctx.clinicId, [foreignKey]: id }, attributes: ['branchId'], raw: true });
  if (!scope.allBranches && (!links.length || links.some((link) => !scope.branchIds.includes(link.branchId)))) {
    throw forbidden(`This ${label.toLowerCase()} is also used outside your branch access`, { code: 'CATALOG_CROSS_BRANCH' });
  }
  return item;
}

async function replaceServiceBranches(serviceId, clinicId, branchIds, transaction) {
  await ServiceBranch.destroy({ where: { clinicId, serviceId }, transaction });
  await ServiceBranch.bulkCreate(branchIds.map((branchId) => ({ clinicId, serviceId, branchId })), { transaction });
}

function duplicateName(err) { return err?.name === 'SequelizeUniqueConstraintError' || err?.original?.code === 'ER_DUP_ENTRY'; }

async function saveService(req, ctx, scope, body, id = null) {
  const branchIds = await validateBranches(ctx, scope, body.branchIds);
  try {
    const result = await sequelize.transaction(async (transaction) => {
      let row;
      if (id) row = await assertCatalogEditable(ctx, scope, ClinicServiceItem, ServiceBranch, id, 'serviceId', 'Service');
      const values = { name: body.name, description: body.description || null, category: body.category || null, price: body.price, specialities: body.specialities, ...(body.status ? { status: body.status } : {}) };
      if (row) await row.update(values, { transaction });
      else row = await ClinicServiceItem.create({ ...values, clinicId: ctx.clinicId }, { transaction });
      await replaceServiceBranches(row.id, ctx.clinicId, branchIds, transaction);
      const action = id ? AUDIT.SERVICE_UPDATED : AUDIT.SERVICE_CREATED;
      await audit.log({ userId: req.user.id, clinicId: ctx.clinicId, action, entityType: 'service', entityId: row.id, req, metadata: { branchIds }, transaction });
      return row;
    });
    return getService(ctx, scope, result.id);
  } catch (err) { if (duplicateName(err)) throw conflict('A service with this name already exists in the clinic', { code: 'SERVICE_NAME_TAKEN' }); throw err; }
}

async function setServiceStatus(req, ctx, scope, id, status) {
  const row = await assertCatalogEditable(ctx, scope, ClinicServiceItem, ServiceBranch, id, 'serviceId', 'Service');
  await row.update({ status });
  await audit.log({ userId: req.user.id, clinicId: ctx.clinicId, action: AUDIT.SERVICE_UPDATED, entityType: 'service', entityId: row.id, req, metadata: { status } });
  return getService(ctx, scope, id);
}

async function packageBranches(ctx, rows) {
  if (!rows.length) return new Map();
  const links = await PackageBranch.findAll({ where: { clinicId: ctx.clinicId, packageId: { [Op.in]: rows.map((row) => row.id) } }, include: [{ model: Branch, as: 'branch', attributes: ['id', 'name', 'status'] }] });
  const result = new Map();
  links.forEach((link) => { if (link.branch) { if (!result.has(link.packageId)) result.set(link.packageId, []); result.get(link.packageId).push(link); } });
  return result;
}

async function packageServices(ctx, rows) {
  if (!rows.length) return new Map();
  const links = await PackageService.findAll({ where: { clinicId: ctx.clinicId, packageId: { [Op.in]: rows.map((row) => row.id) } }, include: [{ model: ClinicServiceItem, as: 'service', attributes: ['id', 'name', 'status'] }] });
  const result = new Map();
  links.forEach((link) => { if (link.service) { if (!result.has(link.packageId)) result.set(link.packageId, []); result.get(link.packageId).push({ id: link.service.id, name: link.service.name, status: link.service.status, quantity: link.quantity }); } });
  return result;
}

function serializePackage(row, branchLinks, serviceLinks) {
  return { id: row.id, name: row.name, description: row.description, price: Number(row.price), validityDays: row.validityDays, usageLimit: row.usageLimit, status: row.status, branches: (branchLinks.get(row.id) || []).map((link) => ({ id: link.branch.id, name: link.branch.name, status: link.branch.status })), services: serviceLinks.get(row.id) || [], createdAt: row.createdAt, updatedAt: row.updatedAt };
}

async function listPackages(ctx, scope, query) {
  let ids = null;
  if (!scope.allBranches) {
    const links = await PackageBranch.findAll({ where: { clinicId: ctx.clinicId, branchId: { [Op.in]: scope.branchIds } }, attributes: ['packageId'], raw: true });
    ids = [...new Set(links.map((link) => link.packageId))];
  }
  const where = { clinicId: ctx.clinicId };
  if (ids) where.id = { [Op.in]: ids };
  if (query.status) where.status = query.status;
  if (query.search) where.name = { [Op.like]: `%${query.search.replace(/[%_]/g, '\\$&')}%` };
  const { rows, count } = await ClinicPackage.findAndCountAll({ where, order: [['name', 'ASC']], limit: query.limit, offset: (query.page - 1) * query.limit });
  const [branches, services] = await Promise.all([packageBranches(ctx, rows), packageServices(ctx, rows)]);
  const items = rows.map((row) => serializePackage(row, branches, services));
  const visible = scope.allBranches ? items : items.map((item) => ({ ...item, branches: item.branches.filter((branch) => scope.branchIds.includes(branch.id)) }));
  return { items: visible, total: count, page: query.page, limit: query.limit };
}

async function getPackage(ctx, scope, id) {
  const row = await ClinicPackage.findOne({ where: { id, clinicId: ctx.clinicId } });
  if (!row) throw notFound('Package not found');
  const [branches, services] = await Promise.all([packageBranches(ctx, [row]), packageServices(ctx, [row])]);
  const item = serializePackage(row, branches, services);
  if (!scope.allBranches && !item.branches.some((branch) => scope.branchIds.includes(branch.id))) throw notFound('Package not found');
  return scope.allBranches ? item : { ...item, branches: item.branches.filter((branch) => scope.branchIds.includes(branch.id)) };
}

async function savePackage(req, ctx, scope, body, id = null) {
  const branchIds = await validateBranches(ctx, scope, body.branchIds);
  const serviceIds = distinct(body.services.map((row) => row.serviceId), 'INVALID_PACKAGE_SERVICES', 'Services');
  if (!scope.allBranches && id) await assertCatalogEditable(ctx, scope, ClinicPackage, PackageBranch, id, 'packageId', 'Package');
  if (id && scope.allBranches) {
    const exists = await ClinicPackage.findOne({ where: { id, clinicId: ctx.clinicId } });
    if (!exists) throw notFound('Package not found');
  }
  const services = await ClinicServiceItem.findAll({ where: { clinicId: ctx.clinicId, id: { [Op.in]: serviceIds }, status: 'active' }, attributes: ['id'] });
  if (services.length !== serviceIds.length) throw badRequest('A package can include only active services from this clinic', { code: 'INVALID_PACKAGE_SERVICES' });
  const availability = await ServiceBranch.findAll({ where: { clinicId: ctx.clinicId, serviceId: { [Op.in]: serviceIds }, branchId: { [Op.in]: branchIds } }, attributes: ['serviceId', 'branchId'], raw: true });
  const availableKeys = new Set(availability.map((row) => `${row.serviceId}:${row.branchId}`));
  if (serviceIds.some((serviceId) => branchIds.some((branchId) => !availableKeys.has(`${serviceId}:${branchId}`)))) {
    throw badRequest('Every included service must be available at every package branch', { code: 'PACKAGE_SERVICE_BRANCH_MISMATCH' });
  }
  try {
    const result = await sequelize.transaction(async (transaction) => {
      let row = null;
      if (id) row = await ClinicPackage.findOne({ where: { id, clinicId: ctx.clinicId }, transaction, lock: transaction.LOCK.UPDATE });
      if (id && !row) throw notFound('Package not found');
      const values = { name: body.name, description: body.description || null, price: body.price, validityDays: body.validityDays, usageLimit: body.usageLimit, status: body.status };
      if (row) await row.update(values, { transaction });
      else row = await ClinicPackage.create({ ...values, clinicId: ctx.clinicId }, { transaction });
      await PackageBranch.destroy({ where: { clinicId: ctx.clinicId, packageId: row.id }, transaction });
      await PackageBranch.bulkCreate(branchIds.map((branchId) => ({ clinicId: ctx.clinicId, packageId: row.id, branchId })), { transaction });
      await PackageService.destroy({ where: { clinicId: ctx.clinicId, packageId: row.id }, transaction });
      await PackageService.bulkCreate(body.services.map((service) => ({ clinicId: ctx.clinicId, packageId: row.id, ...service })), { transaction });
      await audit.log({ userId: req.user.id, clinicId: ctx.clinicId, action: id ? AUDIT.PACKAGE_UPDATED : AUDIT.PACKAGE_CREATED, entityType: 'package', entityId: row.id, req, metadata: { branchIds, serviceIds }, transaction });
      return row;
    });
    return getPackage(ctx, scope, result.id);
  } catch (err) { if (duplicateName(err)) throw conflict('A package with this name already exists in the clinic', { code: 'PACKAGE_NAME_TAKEN' }); throw err; }
}

module.exports = { listServices, getService, saveService, setServiceStatus, listPackages, getPackage, savePackage };

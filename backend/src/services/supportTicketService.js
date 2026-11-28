'use strict';

const { Op } = require('sequelize');
const { randomUUID } = require('crypto');
const { SupportTicket, SupportTicketReply, Clinic, User, UserPlatformRole, Role, sequelize } = require('../models');
const audit = require('./auditService');
const { notFound, badRequest } = require('../utils/errors');

function pageOf(query = {}) { const page = Math.max(1, Number(query.page) || 1); const limit = Math.min(100, Math.max(1, Number(query.limit) || 20)); return { page, limit, offset: (page - 1) * limit }; }

async function clinicCreate(ctx, user, input, req) {
  const ticket = await SupportTicket.create({ ticketNumber: `CS-SUP-${new Date().getUTCFullYear()}-${randomUUID().replaceAll('-', '').slice(0, 10).toUpperCase()}`, clinicId: ctx.clinicId, createdBy: user.id, subject: input.subject, description: input.description, priority: input.priority || 'normal', status: 'open' });
  await audit.log({ userId: user.id, clinicId: ctx.clinicId, action: 'support.ticket.created', entityType: 'support_ticket', entityId: ticket.id, req, metadata: { priority: ticket.priority } });
  return ticket;
}

async function clinicList(ctx, userId, query = {}) {
  const { page, limit, offset } = pageOf(query); const where = { clinicId: ctx.clinicId };
  if (query.status && query.status !== 'all') where.status = query.status;
  const { rows, count } = await SupportTicket.findAndCountAll({ where, include: [{ model: User, as: 'creator', attributes: ['id','name'] }], order: [['updatedAt','DESC']], limit, offset });
  return { items: rows, pagination: { page, limit, total: count, totalPages: Math.max(1, Math.ceil(count / limit)) } };
}

async function ticketView(id, where = {}, includeInternal = true) {
  const ticket = await SupportTicket.findOne({ where: { id: Number(id), ...where }, include: [
    { model: Clinic, as: 'clinic', attributes: ['id','name'] },
    { model: User, as: 'creator', attributes: ['id','name','email','mobile'] },
    { model: User, as: 'assignee', attributes: ['id','name','email'] },
    { model: SupportTicketReply, as: 'replies', where: includeInternal ? undefined : { isInternal: false }, required: false, include: [{ model: User, as: 'author', attributes: ['id','name'] }], order: [['createdAt','ASC']] },
  ] });
  if (!ticket) throw notFound('Support ticket not found'); return ticket;
}

async function clinicDetails(ctx, id) { return ticketView(id, { clinicId: ctx.clinicId }, false); }

async function adminList(query = {}) {
  const { page, limit, offset } = pageOf(query); const where = {};
  if (query.status && query.status !== 'all') where.status = query.status;
  if (query.priority && query.priority !== 'all') where.priority = query.priority;
  if (query.clinicId) where.clinicId = Number(query.clinicId);
  if (query.search) where[Op.or] = [{ ticketNumber: { [Op.like]: `%${query.search}%` } }, { subject: { [Op.like]: `%${query.search}%` } }];
  const clinicWhere = query.clinicSearch ? { name: { [Op.like]: `%${query.clinicSearch}%` } } : undefined;
  const { rows, count } = await SupportTicket.findAndCountAll({ where, include: [{ model: Clinic, as: 'clinic', attributes: ['id','name'], where: clinicWhere, required: Boolean(clinicWhere) }, { model: User, as: 'creator', attributes: ['id','name'] }, { model: User, as: 'assignee', attributes: ['id','name'], required: false }], order: [['updatedAt','DESC']], limit, offset });
  return { items: rows, pagination: { page, limit, total: count, totalPages: Math.max(1, Math.ceil(count / limit)) } };
}

async function adminDetails(id) { return ticketView(id); }

async function assertSuperAdmin(userId, transaction) {
  const link = await UserPlatformRole.findOne({ where: { userId }, include: [{ model: Role, as: 'role', where: { slug: 'super_admin', scope: 'platform', isActive: true }, required: true }, { model: User, as: 'user', attributes: [], where: { status: 'active' }, required: true }], transaction });
  if (!link) throw badRequest('Assign tickets to an active Super Admin account', { code: 'INVALID_ASSIGNEE' });
}

async function adminUpdate(id, input, req) {
  const ticketId = await sequelize.transaction(async (transaction) => {
    const ticket = await SupportTicket.findByPk(Number(id), { transaction, lock: transaction.LOCK.UPDATE }); if (!ticket) throw notFound('Support ticket not found');
    if (input.assignedTo !== undefined && input.assignedTo !== null) await assertSuperAdmin(input.assignedTo, transaction);
    const previous = { status: ticket.status, assignedTo: ticket.assignedTo };
    await ticket.update(input, { transaction });
    await audit.log({ userId: req.user.id, clinicId: ticket.clinicId, action: 'support.ticket.updated', entityType: 'support_ticket', entityId: ticket.id, req, metadata: { previous, changes: input }, transaction });
    return ticket.id;
  });
  return ticketView(ticketId, {}, true);
}

async function addReply(id, author, input, req, platformAdmin = false) {
  const ticketId = await sequelize.transaction(async (transaction) => {
    const ticket = await SupportTicket.findOne({ where: { id: Number(id), ...(platformAdmin ? {} : { clinicId: req.clinicContext.clinicId }) }, transaction, lock: transaction.LOCK.UPDATE });
    if (!ticket) throw notFound('Support ticket not found');
    const reply = await SupportTicketReply.create({ ticketId: ticket.id, authorId: author.id, body: input.body, isInternal: platformAdmin && Boolean(input.isInternal) }, { transaction });
    const status = input.isInternal ? ticket.status : platformAdmin ? 'waiting' : 'open';
    if (ticket.status !== 'closed' && ticket.status !== 'resolved') await ticket.update({ status }, { transaction });
    await audit.log({ userId: author.id, clinicId: ticket.clinicId, action: platformAdmin ? 'support.ticket.admin_replied' : 'support.ticket.clinic_replied', entityType: 'support_ticket', entityId: ticket.id, req, metadata: { isInternal: reply.isInternal }, transaction });
    return ticket.id;
  });
  return ticketView(ticketId, {}, platformAdmin ? true : false);
}

module.exports = { clinicCreate, clinicList, clinicDetails, adminList, adminDetails, adminUpdate, addReply };

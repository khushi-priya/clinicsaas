'use strict';

const { Op } = require('sequelize');
const { Clinic, ClinicMembership, Role, User, ClinicApprovalRequest } = require('../models');
const clinicAdminService = require('../services/superAdminClinicService');
const { success, asyncHandler } = require('../utils/responseHandler');
const { badRequest, notFound } = require('../utils/errors');

/** Platform view of registered clinics (super_admin only - enforced in the route). */
const listClinics = asyncHandler(async (req, res) => {
  const where = {};
  if (req.query.status) where.status = String(req.query.status);
  const clinics = await Clinic.findAll({ where, order: [['id', 'DESC']], limit: 200 });
  const owners = await ClinicMembership.findAll({
    where: { clinicId: { [Op.in]: clinics.map((c) => c.id) } },
    include: [{ model: Role, as: 'role', where: { slug: 'clinic_owner' } }, { model: User, as: 'user' }],
  });
  const ownerByClinic = new Map(owners.map((m) => [m.clinicId, m.user]));
  return success(res, {
    data: {
      clinics: clinics.map((c) => ({
        id: c.id, name: c.name, slug: c.slug, email: c.email, city: c.city, status: c.status, createdAt: c.createdAt,
        owner: ownerByClinic.get(c.id) ? { name: ownerByClinic.get(c.id).name, email: ownerByClinic.get(c.id).email } : null,
      })),
    },
  });
});

const setClinicStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (status === 'suspended') {
    const result = await clinicAdminService.changeClinicStatus(req.params.id, 'suspend', req.body.reason, req);
    return success(res, { message: 'Clinic suspended', data: result });
  }
  const request = await ClinicApprovalRequest.findOne({ where: { clinicId: Number(req.params.id) } });
  if (!request) throw notFound('Clinic request not found');
  if (status === 'active') {
    const result = await clinicAdminService.approveClinic(request.id, req);
    return success(res, { message: 'Clinic approved', data: result });
  }
  if (status === 'rejected') {
    const result = await clinicAdminService.rejectClinic(request.id, req.body.reason, req);
    return success(res, { message: 'Clinic rejected', data: result });
  }
  throw badRequest('Use the approval or reactivation action to change clinic status');
});

module.exports = { listClinics, setClinicStatus };

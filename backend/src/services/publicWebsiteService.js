'use strict';

const { Op } = require('sequelize');
const { Clinic, Branch, ClinicWorkingHour, ClinicHoliday, ClinicMembership, Role, User, DoctorProfile, DoctorBranchSetting, ClinicServiceItem, MediaAsset } = require('../models');
const { notFound } = require('../utils/errors');

// Normalize common display variants before exposing public care areas. Doctor
// profiles currently store speciality names (rather than category IDs), so
// compare their normalized labels consistently and remove duplicates.
function normalizeSpeciality(value) {
  const label = String(value || '').trim().replace(/\s+/g, ' ');
  if (!label) return '';
  const key = label.toLocaleLowerCase().replace(/[._-]+/g, ' ').replace(/\s+/g, ' ').trim();
  const aliases = {
    'dermatlology': 'Dermatology',
    'dermatology': 'Dermatology',
    'dentist': 'Dentistry',
    'dentistry': 'Dentistry',
  };
  return aliases[key] || label.replace(/\b\p{L}/gu, (letter) => letter.toLocaleUpperCase());
}

function uniqueSpecialities(values) {
  const byKey = new Map();
  for (const value of values) {
    const label = normalizeSpeciality(value);
    if (label && !byKey.has(label.toLocaleLowerCase())) byKey.set(label.toLocaleLowerCase(), label);
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b));
}

async function getBySlug(slug, { allowUnpublished = false } = {}) {
  const where = { slug, status: 'active' };
  if (!allowUnpublished) where.websitePublished = true;
  const clinic = await Clinic.findOne({ where, attributes: ['id', 'name', 'slug', 'description', 'websiteHeadline', 'email', 'mobile', 'website', 'address', 'city', 'state', 'country', 'postalCode', 'speciality', 'additionalSpecialities', 'currency', 'websitePublished'] });
  if (!clinic) throw notFound('Clinic website not found');
  const [branches, hours, holidays, services, profiles, assets] = await Promise.all([
    Branch.findAll({ where: { clinicId: clinic.id, status: 'active' }, attributes: ['id', 'name', 'address', 'addressLine2', 'city', 'state', 'postalCode', 'phone', 'email'] }),
    ClinicWorkingHour.findAll({ where: { clinicId: clinic.id }, attributes: ['dayOfWeek', 'sessionIndex', 'startTime', 'endTime'], order: [['dayOfWeek', 'ASC'], ['sessionIndex', 'ASC']] }),
    ClinicHoliday.findAll({ where: { clinicId: clinic.id, endDate: { [Op.gte]: new Date().toISOString().slice(0, 10) } }, attributes: ['startDate', 'endDate', 'name', 'kind'], order: [['startDate', 'ASC']] }),
    ClinicServiceItem.findAll({ where: { clinicId: clinic.id, status: 'active' }, attributes: ['id', 'name', 'description', 'category', 'specialities'] }),
    DoctorProfile.findAll({ where: { clinicId: clinic.id }, attributes: ['membershipId', 'qualifications', 'specialities', 'experienceYears', 'biography'], include: [{ model: ClinicMembership, as: 'membership', where: { clinicId: clinic.id, status: 'active' }, include: [{ model: User, as: 'user', where: { status: 'active' }, attributes: ['name'] }, { model: Role, as: 'role', where: { slug: 'doctor' }, attributes: ['name'] }] }] }),
    MediaAsset.findAll({ where: { clinicId: clinic.id, purpose: { [Op.in]: ['logo', 'cover', 'banner', 'video', 'gallery', 'doctor', 'branch', 'service', 'speciality'] } }, attributes: ['id', 'purpose', 'relatedEntityId', 'secureUrl', 'width', 'height', 'mimeType', 'resourceType'], order: [['createdAt', 'DESC']] }),
  ]);
  const doctorIds = profiles.map((p) => p.membershipId).filter(Boolean);
  const doctorBranches = doctorIds.length ? await DoctorBranchSetting.findAll({ where: { membershipId: { [Op.in]: doctorIds }, clinicId: clinic.id }, attributes: ['membershipId', 'consultationFee'], include: [{ model: Branch, as: 'branch', where: { status: 'active' }, attributes: ['id', 'name'] }] }) : [];
  return {
    clinic: clinic.toJSON(), branches: branches.map((branch) => ({ ...branch.toJSON(), image: assets.find((a) => a.purpose === 'branch' && a.relatedEntityId === branch.id)?.secureUrl || null })), workingHours: hours, holidays,
    specialities: uniqueSpecialities([clinic.speciality, ...(clinic.additionalSpecialities || []), ...profiles.flatMap((p) => p.specialities || [])]),
    doctors: profiles.filter((p) => p.membership?.user).map((p) => ({ membershipId: p.membershipId, name: p.membership.user.name, qualifications: p.qualifications, specialities: uniqueSpecialities(p.specialities || []), experienceYears: p.experienceYears, biography: p.biography, image: assets.find((a) => a.purpose === 'doctor' && a.relatedEntityId === p.membershipId)?.secureUrl || null, branches: doctorBranches.filter((b) => b.membershipId === p.membershipId && b.branch).map((b) => ({ ...b.branch.toJSON(), consultationFee: b.consultationFee })) })),
    services: services.map((service) => ({ ...service.toJSON(), image: assets.find((a) => a.purpose === 'service' && a.relatedEntityId === service.id)?.secureUrl || null })), assets: assets.map((a) => ({ id: a.id, purpose: a.purpose, relatedEntityId: a.relatedEntityId, url: a.secureUrl, width: a.width, height: a.height, mimeType: a.mimeType, resourceType: a.resourceType })),
  };
}

async function getPreview(clinicId) {
  const clinic = await Clinic.findOne({ where: { id: clinicId, status: 'active' }, attributes: ['slug'] });
  if (!clinic) throw notFound('Clinic website not found');
  return getBySlug(clinic.slug, { allowUnpublished: true });
}

const cleanText = (value) => String(value || '').trim().toLocaleLowerCase();

async function discover({ query = '', city = '', speciality = '' } = {}) {
  const clinics = await Clinic.findAll({
    where: { status: 'active', websitePublished: true, ...(city.trim() ? { city: { [Op.like]: `%${city.trim()}%` } } : {}) },
    attributes: ['id', 'slug'], order: [['name', 'ASC']], limit: 100,
  });
  const sites = await Promise.all(clinics.map((clinic) => getBySlug(clinic.slug)));
  const q = cleanText(query);
  const selectedSpeciality = cleanText(speciality);
  const matches = sites.filter((site) => {
    const specialties = site.specialities || [];
    if (selectedSpeciality && !specialties.some((name) => cleanText(name) === selectedSpeciality)) return false;
    if (!q) return true;
    return [site.clinic.name, site.clinic.city, ...specialties, ...site.doctors.flatMap((doctor) => [doctor.name, doctor.qualifications, ...(doctor.specialities || [])])]
      .some((value) => cleanText(value).includes(q));
  });
  const clinicCards = matches.map((site) => {
    const logo = site.assets.find((asset) => asset.purpose === 'logo') || null;
    const cover = site.assets.find((asset) => asset.purpose === 'cover') || site.assets.find((asset) => asset.purpose === 'banner') || null;
    const fees = site.doctors.flatMap((doctor) => doctor.branches.map((branch) => Number(branch.consultationFee)).filter((fee) => Number.isFinite(fee) && fee > 0));
    return {
      id: site.clinic.id, name: site.clinic.name, slug: site.clinic.slug,
      city: site.clinic.city || site.branches.find((branch) => branch.city)?.city || null,
      speciality: site.clinic.speciality || site.specialities[0] || null,
      specialities: site.specialities, doctorCount: site.doctors.length,
      consultationFeeFrom: fees.length ? Math.min(...fees) : null, currency: site.clinic.currency || null,
      logo: logo?.url || null, cover: cover?.url || null,
    };
  });
  const doctorCards = matches.flatMap((site) => site.doctors.map((doctor) => ({
    ...doctor, clinic: { name: site.clinic.name, slug: site.clinic.slug, city: site.clinic.city || null, currency: site.clinic.currency || null, phone: site.clinic.mobile || site.branches[0]?.phone || null, email: site.clinic.email || null },
  })));
  return { clinics: clinicCards, doctors: doctorCards, specialities: [...new Set(matches.flatMap((site) => site.specialities))].sort((a, b) => a.localeCompare(b)) };
}

module.exports = { getBySlug, getPreview, discover, normalizeSpeciality, uniqueSpecialities };

'use strict';

const { z, trimmed, email, mobile, optionalEmail, password } = require('./common');

const optionalText = (max) => z.preprocess((v) => (v === '' || v === null ? undefined : v), z.string().trim().max(max).optional());
const optionalCount = z.preprocess((v) => (v === '' || v === null || v === undefined ? undefined : Number(v)), z.number().int().min(0).max(50000).optional());
const optionalUrl = z.preprocess((v) => (v === '' || v === null ? undefined : v), z.string().trim().url().max(255).optional());

// .strict() everywhere: any attempt to smuggle in fields such as "role", "roleId" or "status" is rejected.
const clinicRegistration = z
  .object({
    clinic: z
      .object({
        name: trimmed(190, 'Clinic name').refine((v) => v.length >= 2, 'Clinic name is too short'),
        speciality: trimmed(150, 'Speciality'),
        specialityIds: z.array(z.coerce.number().int().positive()).max(30).optional(),
        email,
        mobile,
        address: trimmed(255, 'Address'),
        city: trimmed(100, 'City'),
        state: trimmed(100, 'State'),
        country: trimmed(100, 'Country'),
        postalCode: trimmed(20, 'Postal code'),
        registrationNumber: optionalText(100),
        website: optionalUrl,
        doctorCount: optionalCount,
        staffCount: optionalCount,
        description: optionalText(2000),
      })
      .strict(),
    owner: z
      .object({
        name: trimmed(150, 'Owner name').refine((v) => v.length >= 2, 'Owner name is too short'),
        email,
        mobile,
        password,
        confirmPassword: password,
      })
      .strict(),
  })
  .strict();

const patientRegistration = z
  .object({
    name: trimmed(150, 'Full name').refine((v) => v.length >= 2, 'Full name is too short'),
    mobile,
    email: optionalEmail,
    password,
    confirmPassword: password,
    dateOfBirth: z.preprocess(
      (v) => (v === '' || v === null ? undefined : v),
      z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD')
        .refine((v) => !Number.isNaN(Date.parse(v)) && new Date(v) < new Date(), 'Enter a valid date of birth')
        .optional()
    ),
    gender: z.preprocess((v) => (v === '' || v === null ? undefined : v), z.enum(['male', 'female', 'other', 'unspecified']).optional()),
  })
  .strict();

module.exports = { clinicRegistration, patientRegistration, optionalText };

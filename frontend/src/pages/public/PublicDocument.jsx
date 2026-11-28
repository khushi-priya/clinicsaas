import { Link } from 'react-router-dom';
import { ArrowLeft, HeartPulse } from 'lucide-react';

const content = {
  help: {
    title: 'Help',
    intro: 'Browse the public directory without signing in. ClinicSuite shows information clinics have made public and helps you reach them directly.',
    sections: [
      ['Finding a clinic or doctor', 'Use the homepage search for a clinic, doctor, speciality or city. You can also choose a speciality card to narrow the directory. Open a clinic profile to review its published details.'],
      ['Arranging an appointment', 'Online appointment booking is not available in the public directory. Use the phone number, email or website shown on a clinic profile to ask about availability and arrange your visit.'],
      ['Patient accounts', 'Use Patient Login to access an existing account or Patient Registration to create one. Use the password recovery link on the sign-in page if you cannot access your account.'],
      ['Clinic accounts', 'Clinic owners can register a clinic or use Clinic Login to manage an existing clinic workspace. Public profile details and images are managed from the clinic website settings.'],
    ],
  },
  privacy: {
    title: 'Privacy notice',
    intro: 'This notice explains the information shown on ClinicSuite public pages and the account information used to provide ClinicSuite services.',
    sections: [
      ['Public clinic information', 'When a clinic publishes its profile, its name, contact details, locations, services, doctor profiles and uploaded website images can be viewed by anyone. Clinics manage the information they publish.'],
      ['Account information', 'When you register or sign in, ClinicSuite uses the account details you provide to create and protect your account and provide the requested portal features. Verification messages may be sent to the contact method you submit.'],
      ['Contacting a clinic', 'ClinicSuite public profiles link to contact details provided by clinics. If you contact a clinic, that conversation is between you and the clinic.'],
      ['Questions', 'For questions about clinic profile information, contact the clinic through the details on its public profile. For account access, use the sign-in and password recovery options in ClinicSuite.'],
    ],
  },
  terms: {
    title: 'Terms of use',
    intro: 'ClinicSuite helps people discover published clinic profiles. Public information is provided by the clinics that manage those profiles.',
    sections: [
      ['Clinic information', 'Clinic details, doctor profiles, services, contact information and fees may be supplied or updated by the clinic. Confirm current availability, fees and services directly with the clinic.'],
      ['Appointments and care', 'Online appointment booking is not currently available through the public directory. Contact the clinic directly to arrange a visit. ClinicSuite is not an emergency service and does not replace advice from a qualified healthcare professional.'],
      ['Using the directory', 'Use public clinic information for personal care discovery. Do not misuse the directory, attempt unauthorized access, or submit information that you are not authorized to provide.'],
      ['Clinic accounts', 'Clinic users are responsible for keeping their sign-in credentials private and for ensuring the clinic content they publish is accurate and authorized.'],
    ],
  },
};

export default function PublicDocument({ type }) {
  const page = content[type] || content.privacy;
  return <div className="min-h-screen bg-[#f7fafb]">
    <header className="border-b border-slate-100 bg-white"><div className="mx-auto flex max-w-4xl items-center justify-between px-5 py-4"><Link to="/" className="inline-flex items-center gap-2 font-bold text-[#123b50]"><span className="grid h-9 w-9 place-items-center rounded-xl bg-[#087e8b] text-white"><HeartPulse className="h-5 w-5" /></span>ClinicSuite</Link><Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-[#087e8b]"><ArrowLeft className="h-4 w-4" />Back to directory</Link></div></header>
    <main className="mx-auto max-w-4xl px-5 py-12 sm:py-16"><p className="text-xs font-bold uppercase tracking-[.18em] text-[#087e8b]">ClinicSuite information</p><h1 className="mt-3 text-3xl font-bold tracking-tight text-[#123b50] sm:text-4xl">{page.title}</h1><p className="mt-4 max-w-3xl text-base leading-7 text-slate-600">{page.intro}</p><div className="mt-9 space-y-7">{page.sections.map(([title, body]) => <section key={title} className="rounded-2xl border border-slate-100 bg-white p-5 sm:p-6"><h2 className="font-semibold text-[#123b50]">{title}</h2><p className="mt-2 text-sm leading-6 text-slate-600">{body}</p></section>)}</div><p className="mt-8 text-xs text-slate-500">If information changes, this page will be updated to reflect the current ClinicSuite public directory experience.</p></main>
  </div>;
}

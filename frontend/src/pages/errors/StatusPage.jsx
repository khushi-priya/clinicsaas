import { Link } from 'react-router-dom';

export default function StatusPage({ icon: Icon, tone = 'primary', title, message, actions }) {
  const tones = { primary: 'bg-primary-50 text-primary-600', danger: 'bg-red-50 text-red-600', warn: 'bg-amber-50 text-amber-600' };
  return (
    <div className="grid min-h-screen place-items-center px-4">
      <div className="card w-full max-w-md p-8 text-center">
        <span className={`mx-auto grid h-14 w-14 place-items-center rounded-2xl ${tones[tone]}`}><Icon className="h-7 w-7" aria-hidden /></span>
        <h1 className="mt-5 text-xl font-semibold text-slate-900">{title}</h1>
        <p className="mt-2 text-sm text-slate-600">{message}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">{actions}</div>
      </div>
    </div>
  );
}
export const LinkButton = ({ to, children, secondary = false, onClick, state }) => (
  <Link to={to} state={state} onClick={onClick} className={`rounded-xl px-4 py-2.5 text-sm font-medium ${secondary ? 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50' : 'bg-primary-600 text-white hover:bg-primary-700'}`}>{children}</Link>
);

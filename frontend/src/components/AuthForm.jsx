import { useState } from 'react';
export function AuthForm({ fields, submitLabel, onSubmit }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  async function handleSubmit(event) {
    event.preventDefault(); setError(''); setFieldErrors({});
    const data = Object.fromEntries(new FormData(event.currentTarget));
    if (data.confirmPassword !== undefined && data.password !== data.confirmPassword) { setFieldErrors({ confirmPassword: 'Passwords do not match.' }); return; }
    delete data.confirmPassword;
    setBusy(true);
    try { await onSubmit(data); }
    catch (err) { setError(err.message); setFieldErrors(Object.fromEntries((err.details || []).map(d => [d.field, d.message]))); }
    finally { setBusy(false); }
  }
  return <form className="auth-form" onSubmit={handleSubmit}>
    {error && <div className="notice error" role="alert">{error}</div>}
    {fields.map(({ name, label, hint, ...props }) => <div className="field" key={name}>
      <label htmlFor={name}>{label}</label><input id={name} name={name} required aria-invalid={Boolean(fieldErrors[name])} aria-describedby={fieldErrors[name] ? `${name}-error` : hint ? `${name}-hint` : undefined} {...props}/>
      {fieldErrors[name] ? <small className="field-error" id={`${name}-error`}>{fieldErrors[name]}</small> : hint && <small id={`${name}-hint`}>{hint}</small>}
    </div>)}
    <button className="primary" disabled={busy}>{busy ? 'Please wait…' : submitLabel}</button>
  </form>;
}

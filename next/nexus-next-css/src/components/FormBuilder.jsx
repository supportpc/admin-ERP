'use client';

/**
 * Builds a responsive form from field config (see config/modules.jsx).
 * Includes: RefSelect (dropdown from another module), RichText editor, ImageInput (upload).
 */
import { useEffect, useRef, useState } from 'react';
import { Bold, Heading2, ImagePlus, Italic, Link2, List, ListOrdered, RemoveFormatting, Strikethrough, Trash2, Underline, Upload } from 'lucide-react';
import { api, loadOptions } from '../api/index.js';
import { cx, humanize } from '../utils/format.js';
import { useToast } from '../context/ToastContext.jsx';
import { Spinner } from './ui.jsx';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Returns { field: 'error message' } */
export function validate(fields, values, mode) {
  const errors = {};
  fields.forEach((f) => {
    if (f.readOnly || f.hideInForm) return;
    const v = values[f.name];
    const empty = v === undefined || v === null || String(v).trim() === '';
    const required = f.required && !(f.type === 'password' && mode === 'edit');
    if (required && empty) errors[f.name] = `${f.label} is required`;
    else if (!empty && f.type === 'email' && !EMAIL_RE.test(v)) errors[f.name] = 'Enter a valid email';
    else if (!empty && f.type === 'password' && String(v).length < 6) errors[f.name] = 'Minimum 6 characters';
    else if (!empty && ['number', 'currency', 'percent'].includes(f.type) && Number.isNaN(Number(v))) errors[f.name] = 'Enter a number';
  });
  return errors;
}

export function defaultsFor(fields) {
  return Object.fromEntries(fields.filter((f) => f.default !== undefined).map((f) => [f.name, f.default]));
}

export default function FormBuilder({ fields, values, errors = {}, onChange, mode = 'create' }) {
  return (
    <div className="form-grid">
      {fields.filter((f) => !f.hideInForm && !(f.readOnly && mode === 'create')).map((f) => (
        <Field key={f.name} f={f} value={values[f.name]} error={errors[f.name]} mode={mode} onChange={(v) => onChange(f.name, v)} />
      ))}
    </div>
  );
}

function Field({ f, value, error, onChange, mode }) {
  const full = f.col === 'full' || ['textarea', 'richtext', 'image'].includes(f.type);
  const required = f.required && !(f.type === 'password' && mode === 'edit');
  const Wrap = ['richtext', 'image', 'checkbox'].includes(f.type) ? 'div' : 'label';
  const common = { className: 'input', disabled: f.readOnly, placeholder: f.placeholder, 'aria-invalid': !!error };
  let input;

  switch (f.type) {
    case 'select':
      input = (
        <select {...common} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
          <option value="">Select {f.label.toLowerCase()}</option>
          {f.options.map((o) => {
            const v = typeof o === 'object' ? o.value : o;
            return <option key={v} value={v}>{typeof o === 'object' ? o.label : humanize(String(o))}</option>;
          })}
        </select>
      );
      break;
    case 'ref': input = <RefSelect module={f.ref} value={value} onChange={onChange} placeholder={`Select ${f.label.toLowerCase()}`} />; break;
    case 'textarea': input = <textarea {...common} rows={f.rows || 3} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />; break;
    case 'richtext': input = <RichText value={value || ''} onChange={onChange} />; break;
    case 'image': input = <ImageInput value={value} onChange={onChange} />; break;
    case 'checkbox':
      input = (
        <label className="switch">
          <input type="checkbox" checked={!!Number(value)} onChange={(e) => onChange(e.target.checked ? 1 : 0)} />
          <span className="switch-track" /><span className="switch-label">{Number(value) ? 'Yes' : 'No'}</span>
        </label>
      );
      break;
    case 'currency': case 'number': case 'percent':
      input = (
        <div className="input-affix">
          {f.type === 'currency' && <span className="affix">₹</span>}
          <input {...common} type="number" step="any" inputMode="decimal" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
          {f.type === 'percent' && <span className="affix">%</span>}
        </div>
      );
      break;
    case 'password':
      input = <input {...common} type="password" autoComplete="new-password" placeholder={mode === 'edit' ? 'Leave blank to keep current password' : f.placeholder} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
      break;
    case 'datetime':
      input = <input {...common} type="text" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
      break;
    default:
      input = <input {...common} type={f.type || 'text'} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
  }

  return (
    <Wrap className={cx('field', full && 'col-full', error && 'has-error')}>
      <span className="field-label">{f.label}{required && <em className="req">*</em>}</span>
      {input}
      {error ? <small className="field-error">{error}</small> : f.hint && <small className="field-hint">{f.hint}</small>}
    </Wrap>
  );
}

/* ---------- Dropdown loaded from another module ---------- */
export function RefSelect({ module, value, onChange, placeholder = 'Select', className = 'input', allowEmpty = true }) {
  const [opts, setOpts] = useState(null);
  useEffect(() => {
    let alive = true;
    loadOptions(module).then((o) => alive && setOpts(o)).catch(() => alive && setOpts([]));
    return () => { alive = false; };
  }, [module]);
  return (
    <select className={className} value={value ?? ''} onChange={(e) => onChange(e.target.value)} disabled={!opts}>
      {allowEmpty && <option value="">{opts ? placeholder : 'Loading…'}</option>}
      {(opts || []).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
    </select>
  );
}

/* ---------- Lightweight rich-text editor (no extra library) ---------- */
export function RichText({ value, onChange, minHeight = 180, resetKey }) {
  const ref = useRef(null);
  const last = useRef(value);
  // Only push value into the editor when it changes from outside (prevents cursor jumps)
  useEffect(() => {
    if (ref.current && value !== last.current) { ref.current.innerHTML = value || ''; last.current = value; }
  }, [value]);
  useEffect(() => { if (ref.current) { ref.current.innerHTML = value || ''; last.current = value; } // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  const exec = (cmd, arg) => { ref.current?.focus(); document.execCommand(cmd, false, arg); emit(); };
  const emit = () => { last.current = ref.current.innerHTML; onChange(last.current); };
  const link = () => { const url = window.prompt('Link URL', 'https://'); if (url) exec('createLink', url); };

  const tools = [
    [Bold, 'bold', 'Bold'], [Italic, 'italic', 'Italic'], [Underline, 'underline', 'Underline'], [Strikethrough, 'strikeThrough', 'Strike'],
    [Heading2, 'formatBlock', 'Heading', 'h3'], [List, 'insertUnorderedList', 'Bullets'], [ListOrdered, 'insertOrderedList', 'Numbers'],
  ];
  return (
    <div className="rte">
      <div className="rte-toolbar">
        {tools.map(([Icon, cmd, title, arg]) => (
          <button key={title} type="button" title={title} onMouseDown={(e) => e.preventDefault()} onClick={() => exec(cmd, arg)}><Icon size={15} /></button>
        ))}
        <button type="button" title="Link" onMouseDown={(e) => e.preventDefault()} onClick={link}><Link2 size={15} /></button>
        <button type="button" title="Clear formatting" onMouseDown={(e) => e.preventDefault()} onClick={() => exec('removeFormat')}><RemoveFormatting size={15} /></button>
      </div>
      <div ref={ref} className="rte-area" contentEditable suppressContentEditableWarning style={{ minHeight }} onInput={emit} onBlur={emit} />
    </div>
  );
}

/* ---------- Image upload with preview (or paste URL) ---------- */
export function ImageInput({ value, onChange }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const upload = async (file) => {
    if (!file) return;
    setBusy(true);
    try { const r = await api.upload(file); onChange(r.url); toast.success('Uploaded'); }
    catch (e) { toast.error(e.message); }
    finally { setBusy(false); }
  };
  return (
    <div className="image-input"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); upload(e.dataTransfer.files?.[0]); }}>
      <div className="image-preview" onClick={() => fileRef.current?.click()}>
        {busy ? <Spinner size={22} /> : value ? <img src={value} alt="" /> : <ImagePlus size={26} />}
      </div>
      <div className="image-actions">
        <button type="button" className="btn btn-soft btn-sm" onClick={() => fileRef.current?.click()} disabled={busy}><Upload size={14} />Upload</button>
        {value && <button type="button" className="btn btn-ghost btn-sm text-danger" onClick={() => onChange('')}><Trash2 size={14} />Remove</button>}
        <input className="input input-sm" placeholder="…or paste image URL" value={value?.startsWith('data:') ? '' : value || ''} onChange={(e) => onChange(e.target.value)} />
        <small className="field-hint">Drag & drop, PNG/JPG/WebP up to 5 MB</small>
      </div>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
    </div>
  );
}

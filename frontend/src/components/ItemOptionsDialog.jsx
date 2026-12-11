import { useEffect, useRef, useState } from 'react';
import { cleanOptions, optionGroups, presetOptions, toggleChecklist } from '../data/options.js';
import { money } from '../format.js';

// <dialog> bawaan browser: fokus terkunci di dalamnya dan tombol Esc menutup.
export default function ItemOptionsDialog({ menu, initial, stockProblem, onSave, onClose }) {
  const ref = useRef(null);
  const [selected, setSelected] = useState(() => initial ?? presetOptions(menu));
  const groups = optionGroups(menu, selected);
  const missing = groups.filter((g) => !selected[g.key] && !g.preset);
  const emptyChecklist = groups.filter((g) => g.type === 'checklist' && !(selected[g.key] ?? g.preset).length);
  const ready = (() => {
    try { return cleanOptions(menu, { ...presetFor(groups), ...selected }); } catch { return null; }
  })();
  const problem = ready && stockProblem ? stockProblem(ready) : null;

  useEffect(() => {
    if (!ref.current.open) ref.current.showModal();
  }, []);

  function toggle(group, value) {
    setSelected((current) => {
      const list = current[group.key] ?? group.preset;
      return { ...current, [group.key]: toggleChecklist(list, value) };
    });
  }

  function choose(key, value) {
    setSelected((current) => {
      const next = { ...current, [key]: value };
      if (key === 'temperature' && value !== 'Es') delete next.ice;
      return next;
    });
  }

  return (
    <dialog ref={ref} className="options-dialog" aria-labelledby="options-title"
      onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <h2 id="options-title">{menu.name}</h2>
      <p>{money(menu.price)}</p>
      {groups.map((group) => (
        <fieldset key={group.key}>
          <legend>{group.label}</legend>
          {group.type === 'checklist' && group.choices.map((choice) => {
            const list = selected[group.key] ?? group.preset;
            return (
              <label key={choice} className={`check ${list.includes(choice) ? 'selected' : ''}`}>
                <input type="checkbox" checked={list.includes(choice)} onChange={() => toggle(group, choice)} />
                {choice}
              </label>
            );
          })}
          {group.type === 'checklist' && (selected[group.key] ?? group.preset).length < group.choices.length && (
            <button type="button" className="select-all"
              onClick={() => setSelected((current) => ({ ...current, [group.key]: [...group.choices] }))}>
              Pilih semua
            </button>
          )}
          {group.type !== 'checklist' && group.choices.map((choice) => {
            const active = (selected[group.key] ?? group.preset) === choice;
            return (
              <button key={choice} type="button" aria-pressed={active}
                className={active ? 'selected' : ''} onClick={() => choose(group.key, choice)}>
                {choice}
              </button>
            );
          })}
        </fieldset>
      ))}
      {missing.length > 0 && (
        <p className="muted">Pilih dulu: {missing.map((g) => g.label.toLowerCase()).join(', ')}.</p>
      )}
      {emptyChecklist.length > 0 && (
        <p className="muted" role="status">Pilih minimal 1 {emptyChecklist[0].key === 'baso' ? 'isi baso aci' : 'pilihan'}.</p>
      )}
      {problem && <p className="problem" role="alert">{problem}</p>}
      <div className="dialog-actions">
        <button type="button" onClick={onClose}>Batal</button>
        <button type="button" className="send" disabled={missing.length > 0 || !ready || Boolean(problem)}
          onClick={() => onSave(ready)}>
          {initial ? 'Simpan perubahan' : 'Tambah ke pesanan'}
        </button>
      </div>
    </dialog>
  );
}

const presetFor = (groups) => Object.fromEntries(
  groups.filter((g) => g.preset).map((g) => [g.key, Array.isArray(g.preset) ? [...g.preset] : g.preset]));

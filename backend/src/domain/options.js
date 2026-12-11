// Pilihan per item. Daftar menu di bawah adalah USULAN sementara; ubah setelah pemilik kedai menjawab.
const SPICE = { key: 'spice', label: 'Tingkat pedas', choices: ['Pedas', 'Sedang', 'Tidak Pedas'] };
const SERVE = { key: 'serve', label: 'Penyajian', choices: ['Makan di Tempat', 'Bungkus'], preset: 'Makan di Tempat' };
const TEMPERATURE = { key: 'temperature', label: 'Panas atau es', choices: ['Panas', 'Es'] };
const ICE = { key: 'ice', label: 'Takaran es', choices: ['Es Normal', 'Es Sedikit'], preset: 'Es Normal' };

// Baso Aci Komplit: 8 pcs dibagi rata ke varian yang dicentang.
export const BASO_VARIANTS = { Original: 'B01', Ayam: 'B02', Keju: 'B03' };
export const BASO_PORTION_PCS = 8;
const BASO = {
  key: 'baso', label: 'Isi baso aci (minimal satu)', type: 'checklist',
  choices: Object.keys(BASO_VARIANTS), preset: Object.keys(BASO_VARIANTS),
};

const ids = (text) => new Set(text.split(/\s+/).filter(Boolean));
const CHECKLIST_BASO = ids('M001');
// Makanan dan camilan yang bisa dipilih pedasnya. Yang belum pasti: M026, M027, M028.
const SPICY = ids(`M001 M002 M003 M004 M005 M006 M007 M008 M009 M010 M011 M012 M013 M014 M015 M016
  M017 M018 M019 M020 M021 M022 M023 M024 M026 M027 M028`);
const HOT_OR_ICED = ids('M030 M031 M034 M035 M037 M038 M039 M048'); // M048 belum pasti
// Belum pasti: M043 M044 M046 M047 (bisa saja ada yang panas).
const ICED_ONLY = ids('M032 M033 M036 M040 M041 M042 M043 M044 M045 M046 M047 M049');

// selected dipakai karena takaran es baru muncul setelah memilih "Es".
export function optionGroups(menu, selected = {}) {
  if (menu.category === 'Minuman') {
    if (HOT_OR_ICED.has(menu.id)) {
      return selected.temperature === 'Es' ? [TEMPERATURE, ICE, SERVE] : [TEMPERATURE, SERVE];
    }
    return ICED_ONLY.has(menu.id) ? [ICE, SERVE] : [SERVE];
  }
  return [
    ...(SPICY.has(menu.id) ? [SPICE] : []),
    ...(CHECKLIST_BASO.has(menu.id) ? [BASO] : []),
    SERVE,
  ];
}

const copy = (value) => (Array.isArray(value) ? [...value] : value);
export const presetOptions = (menu) => Object.fromEntries(
  optionGroups(menu).filter((g) => g.preset).map((g) => [g.key, copy(g.preset)]));

// Hanya menyimpan pilihan yang berlaku, dan menolak yang belum atau salah diisi.
export function cleanOptions(menu, selected = {}) {
  const groups = optionGroups(menu, selected);
  const result = {};
  for (const group of groups) {
    const value = selected[group.key] ?? group.preset;
    if (group.type === 'checklist') {
      const list = Array.isArray(value) ? value : [];
      if (!list.length || new Set(list).size !== list.length || !list.every((v) => group.choices.includes(v))) {
        throw new Error(`Pilih minimal satu untuk ${group.label.toLowerCase()} (${menu.name})`);
      }
      result[group.key] = group.choices.filter((c) => list.includes(c));
    } else {
      if (!group.choices.includes(value)) throw new Error(`Pilih ${group.label.toLowerCase()} untuk ${menu.name}`);
      result[group.key] = value;
    }
  }
  if (Object.keys(selected).some((key) => !(key in result))) {
    throw new Error(`Pilihan tidak sesuai untuk ${menu.name}`);
  }
  return result;
}

// Checklist biasa: setiap ketukan mencentang/menghapus centang, termasuk yang terakhir.
// Boleh kosong sementara; tombol tambah dinonaktifkan sampai minimal satu dicentang.
export const toggleChecklist = (list, value) => (list.includes(value)
  ? list.filter((v) => v !== value) : [...list, value]);

export const optionList = (options) => ['spice', 'baso', 'temperature', 'ice', 'serve']
  .filter((key) => options[key])
  .map((key) => (key === 'baso' ? `Isi: ${options.baso.join(' + ')}` : options[key]));

// Menu sama dengan pilihan sama digabung dalam satu baris.
export const lineKey = (menuId, options) => [menuId, ...optionList(options)].join('|');

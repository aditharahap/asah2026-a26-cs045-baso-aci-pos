"""Menyusun basis pengetahuan chatbot (RAG) dari data tim.

Jalankan dari folder ai-engine:
    python -m src.build_knowledge

Sumber:
    backend/src/domain/catalog.js         menu, harga, kategori, resep, bahan (data tim FS dari dataset DS)
    data-science/rekomendasi_bisnis.md    temuan dan rekomendasi bisnis (data simulasi tim DS)
Hasil (setiap judul "## " menjadi satu potongan pengetahuan):
    knowledge/menu.md, knowledge/bahan.md, knowledge/analisis_penjualan.md
    knowledge/panduan_aplikasi.md ditulis manual dan tidak dibuat ulang oleh script ini.
"""

import json
import re
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REPO = ROOT.parent
KNOWLEDGE_DIR = ROOT / "knowledge"
CATALOG_JS = REPO / "backend" / "src" / "domain" / "catalog.js"
REKOMENDASI_MD = REPO / "data-science" / "rekomendasi_bisnis.md"

CATATAN_DATA = "Angka penjualan berasal dari data simulasi tim Data Science, bukan transaksi asli kedai."


def rupiah(n: int) -> str:
    return "Rp" + f"{n:,}".replace(",", ".")


def load_catalog() -> tuple[list[dict], list[dict]]:
    text = CATALOG_JS.read_text(encoding="utf-8")

    def array(name: str) -> list[dict]:
        match = re.search(rf"const {name} = (\[.*?\n\]);", text, re.S)
        if not match:
            raise ValueError(f"{name} tidak ditemukan di {CATALOG_JS}")
        return json.loads(re.sub(r",\s*\]", "]", match.group(1)))

    return array("DS_INGREDIENTS"), array("DS_MENUS")


def build_menu_md(menus: list[dict], bahan: dict[str, str]) -> str:
    out = ["# Daftar Menu Kedai Baso Aci Classic", ""]
    by_cat = defaultdict(list)
    for m in menus:
        by_cat[m["category"]].append(m)

    for cat, items in by_cat.items():
        harga = [m["price"] for m in items]
        daftar = ", ".join(f"{m['name']} ({rupiah(m['price'])})" for m in items)
        out += [
            f"## Kategori {cat}",
            f"Kategori {cat} berisi {len(items)} menu dengan harga {rupiah(min(harga))} sampai {rupiah(max(harga))}: {daftar}.",
            "",
        ]

    for m in menus:
        if m["recipe"]:
            resep = ", ".join(f"{qty} pcs {bahan[bid]}" for bid, qty in m["recipe"].items())
            resep_txt = f"Bahan utama yang dipotong dari stok per porsi: {resep}."
        else:
            resep_txt = "Bahan menu ini belum dilacak stoknya di aplikasi."
        out += [
            f"## Menu {m['name']}",
            f"{m['name']} ({m['id']}) termasuk kategori {m['category']} dengan harga {rupiah(m['price'])} per porsi. "
            f"{resep_txt} Terjual {m['sold']} porsi selama 92 hari data simulasi.",
            "",
        ]

    top = sorted(menus, key=lambda m: m["sold"], reverse=True)[:5]
    out += [
        "## Menu terlaris menurut data simulasi",
        "Lima menu dengan porsi terjual terbanyak: "
        + ", ".join(f"{m['name']} ({m['sold']} porsi)" for m in top)
        + f". {CATATAN_DATA}",
        "",
    ]
    return "\n".join(out)


def build_bahan_md(ingredients: list[dict], menus: list[dict]) -> str:
    out = [
        "# Bahan Utama dan Stok",
        "",
        "## Daftar bahan utama yang dilacak",
        "Aplikasi melacak "
        + str(len(ingredients))
        + " bahan utama dalam satuan pcs: "
        + ", ".join(f"{i['name']} (stok penuh {i['initialStock']} pcs)" for i in ingredients)
        + ". Sisa stok terkini bisa ditanyakan langsung ke chatbot.",
        "",
    ]
    for i in ingredients:
        pemakai = [f"{m['name']} {m['recipe'][i['id']]} pcs" for m in menus if i["id"] in m["recipe"]]
        out += [
            f"## Bahan {i['name']}",
            f"{i['name']} ({i['id']}) dihitung dalam pcs dengan stok penuh {i['initialStock']} pcs. "
            f"Dipakai oleh menu: {', '.join(pemakai)}.",
            "",
        ]
    return "\n".join(out)


def build_penjualan_md() -> str:
    text = REKOMENDASI_MD.read_text(encoding="utf-8")
    sections = re.split(r"^## ", text, flags=re.M)[1:]
    out = ["# Analisis Penjualan (Data Simulasi)", ""]
    for sec in sections:
        title, _, body = sec.partition("\n")
        body = re.sub(r"\*\*|`", "", body).strip()
        body = re.sub(r"\n\s*\n", "\n", body)
        out += [f"## {title.strip()}", f"{CATATAN_DATA}", body, ""]
    return "\n".join(out)


def main():
    ingredients, menus = load_catalog()
    bahan = {i["id"]: i["name"] for i in ingredients}
    KNOWLEDGE_DIR.mkdir(exist_ok=True)
    files = {
        "menu.md": build_menu_md(menus, bahan),
        "bahan.md": build_bahan_md(ingredients, menus),
        "analisis_penjualan.md": build_penjualan_md(),
    }
    for name, content in files.items():
        (KNOWLEDGE_DIR / name).write_text(content, encoding="utf-8")
        print(f"{name}: {content.count('## ')} potongan")


if __name__ == "__main__":
    main()

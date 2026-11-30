"""Genera los datos estáticos que el sitio público toma del proyecto (clasificación vigente, tipo de anuncio corregido
y publicaciones vinculadas a los anuncios). Nunca se editan a mano: se vuelven a generar con este script.

Uso (desde la raíz del proyecto, D:\\Proyecto Facebook):
    .venv\\Scripts\\python.exe -X utf8 Pagina\\scripts\\generar_datos_proyecto.py
(o `npm.cmd run datos` dentro de Pagina). Correrlo cuando cambie la clasificación del corpus o cuando se vuelva a calcular
el vínculo anuncio-publicación. La base de la captura se abre SOLO en modo lectura (`?mode=ro`).

Qué escribe (todo en Pagina/public/data/proyecto/):
  registro.json            los 13.310 anuncios en columnas: cuenta, fechas, gasto (US$), impresiones, partido, etapa,
                           departamento, formato, tipos de mensaje y publicación vinculada. Sin textos.
                           GASTO: sale de v4.1, que ya está en dólares. Hasta el 2026-11-24 el sitio volvía a dividir por el
                           tipo de cambio los anuncios en pesos y publicaba US$ 1.092.579 en vez de US$ 1.501.086.
  anuncios/NN.json         detalle por anuncio (texto, demografía, departamentos), en 100 partes que se bajan a demanda.
  busqueda.json            texto normalizado de cada anuncio; se baja solo si alguien busca dentro del texto.
  demografia.json          edad y género de cada anuncio; se baja al llegar a esa sección.
  clasificacion.json       corpus analítico de la tesis v18 (N = 11.871) en columnas, sin ids ni textos.
  correccion.json          sensibilidad y especificidad en `test` (n = 209) y 2.000 réplicas bootstrap (Rogan y Gladen, 1978).
  ejemplos.json            un anuncio real y corto por categoría (lista fija abajo).
  publicaciones.json       publicaciones vinculadas, vínculo alto («seguro») o medio («probable»), dentro del período y con
                           fecha. Contadores. NUNCA comentarios ni datos de quien comenta.
  publicaciones_textos.json  extracto del texto de cada publicación (mismo orden), a demanda.
  meta.json                fecha de generación, fechas de las fuentes y conteos de control (los usa verify-data).

No toca corpus/raw, corpus/processed ni corpus/annotations: solo los lee.
"""
from __future__ import annotations

import ast
import datetime as dt
import json
import re
import sqlite3
import sys
import unicodedata
from collections import Counter
from pathlib import Path

import numpy as np
import pandas as pd

AQUI = Path(__file__).resolve().parent
PAGINA = AQUI.parent
RAIZ = PAGINA.parent
SALIDA = PAGINA / "public" / "data"
SALIDA_P = SALIDA / "proyecto"

EXP = RAIZ / "estudios" / "experimentos-clasificacion" / "comparacion_modelos_contexto"
AMP = RAIZ / "estudios" / "experimentos-clasificacion" / "ampliacion_sin_video_v1"
# Desde el 30-nov-2026 (tesis v24): corpus integrado, N = 20.029 = 11.871 de la descarga de 2024 + 8.158 de la descarga completa
# de 2026 (la de 2024 había usado search_terms="NULL", que devuelve casi solo videos). El sitio no distingue las descargas.
CORPUS = AMP / "data" / "tesis_v24" / "anuncios_tesis_v24_descriptivos.csv"
AMP_FINAL = AMP / "data" / "ampliacion_final.csv"                       # anuncios de 2026 de páginas del corpus (con decisiones de Juan)
AMP_OCR = AMP / "data" / "insumo_ampliacion_api_ocr.csv"               # cuerpo y OCR (PaddleOCR) de esos anuncios
PAG_NUEVAS = AMP / "data" / "paginas_nuevas_final.csv"                 # anuncios de las 25 páginas nuevas de campaña
PAG_NUEVAS_API = RAIZ / "corpus" / "interim" / "api_completa_2026" / "paginas_nuevas_anuncios.jsonl"
API_COMPLETA = RAIZ / "corpus" / "interim" / "api_completa_2026" / "anuncios_api_completa.csv"   # demografía y regiones de 2026
ENSAMBLE = EXP / "data" / "anuncios_clasificados_mmbert_ensamble.csv"                      # 13.280 con predicción
TEST = EXP / "config" / "modelo_final" / "test_predicciones_ensamble.csv"                  # test n = 209
TEXTO = RAIZ / "corpus" / "processed" / "anuncios_texto_v4_1.csv"
CRUDO = RAIZ / "corpus" / "raw" / "api" / "anuncios_descarga_api.csv"   # solo para controlar el gasto
TIPOS = RAIZ / "corpus" / "interim" / "tipos_anuncios.csv"
BASE_CAPTURA = RAIZ / "corpus" / "interim" / "facebook_frontend" / "biblioteca" / "biblioteca.sqlite"

# Orden de las categorías en la máscara de bits (bit i = CATS[i]). La clave `cta` es la que usa el sitio.
CATS = [("advocacy", "advocacy"), ("issue", "issue"), ("image", "image"),
        ("call_to_action", "cta"), ("attack", "attack"), ("ceremonial", "ceremonial")]
ETAPAS = {"Primaries": "Internas", "General": "Nacionales", "Runoff": "Balotaje"}
PARTIDOS = ["Frente Amplio", "Partido Nacional", "Partido Colorado", "Otros"]
ALCANCES = {"National": "Nacional", "Montevideo": "Montevideo", "Inland": "Interior"}
# Formato de la pieza según la Biblioteca (v24). Los anuncios del registro que no están en el corpus integrado (muestra
# codificada a mano, excluidos) toman el tipo por archivo descargado: video, imagen o, sin archivo, «otro».
TIPOS_ANUNCIO = ["video", "imagen", "carrusel", "dinamico", "otro"]
MEDIO_A_TIPO = {"video": "video", "imagen": "imagen", "varias imágenes/carrusel": "carrusel", "dinámico sin video": "dinamico",
                "otro": "otro", "sin dato": "otro"}
TIPO_VIEJO = {"video": "video", "imagen": "imagen", "texto": "otro"}

# Período electoral del corpus: publicaciones fuera de él (o sin fecha) no se publican.
DESDE, HASTA = "2023-10-01", "2024-11-24"
CONFIANZA = {"alta": "seguro", "media": "probable"}   # «baja» no se usa
LARGO_EXTRACTO = 220

# Un ejemplo por categoría. Criterio (el mismo para las seis): anuncio del corpus analítico con la categoría predicha
# con probabilidad alta, a lo sumo dos o tres categorías en total, texto del cuerpo de 60 a 260 caracteres, sin
# números de teléfono, y partidos distintos entre los seis. Ver la exploración en el informe de la sesión del 24-nov.
EJEMPLOS = {
    "advocacy": "938812968037502",     # PC, internas: pedido de voto → promoción (guía v14)
    "issue": "738122788427099",        # PN, internas: fuentes laborales
    "image": "537282245312297",        # Otros, nacionales: «candidato responsable, transparente…»
    "cta": "333786689378895",          # PN, internas: «sumate a la transmisión»
    "attack": "7942223495860788",      # FA, nacionales: «prometieron 136 liceos, hicieron 4»
    "ceremonial": "353935424226735",   # FA, internas: puerta a puerta, agradecimiento
}

SEMILLA, B = 1891, 2000


def _fecha_archivo(p: Path) -> str:
    return dt.datetime.fromtimestamp(p.stat().st_mtime).strftime("%Y-%m-%d")


def _escribir(ruta: Path, datos, indent=None) -> None:
    ruta.parent.mkdir(parents=True, exist_ok=True)
    with open(ruta, "w", encoding="utf-8", newline="\n") as f:
        json.dump(datos, f, ensure_ascii=False, separators=None if indent else (",", ":"), indent=indent)
        f.write("\n")
    print(f"  {ruta.relative_to(PAGINA)}  {ruta.stat().st_size / 1024:,.0f} KB")


def cargar_corpus() -> pd.DataFrame:
    c = pd.read_csv(CORPUS, dtype={"id": str, "page_id": str})
    if len(c) != 20029:
        raise SystemExit(f"El corpus analítico tiene {len(c)} filas; se esperaban 20.029 (tesis v24).")
    c["ad_delivery_start_time"] = c["inicio"].astype(str).str[:10]
    c["tipo"] = c["medio"].map(MEDIO_A_TIPO)
    if not c["ad_delivery_start_time"].str.match(r"20\d\d-\d\d-\d\d").all() or c["tipo"].isna().any():
        raise SystemExit("Faltan fechas o formatos para anuncios del corpus analítico.")
    c["mascara"] = sum(c[col].astype(int) * (1 << i) for i, (col, _) in enumerate(CATS))
    c["etapa_s"] = c["stage"].map(ETAPAS)
    c["alcance_s"] = c["reach"].map(ALCANCES)
    c["mes"] = c["ad_delivery_start_time"].str[:7]
    if c[["etapa_s", "alcance_s"]].isna().any().any() or not c["party"].isin(PARTIDOS).all():
        raise SystemExit("Hay valores de etapa, alcance o partido que no se reconocen.")
    return c


def clasificacion(c: pd.DataFrame) -> dict:
    meses = sorted(c["mes"].unique())
    ix = lambda col, valores: [valores.index(v) for v in c[col]]
    return {
        "descripcion": "Corpus analítico de la tesis v24 (descargas de 2024 y 2026 integradas): anuncios fuera de la muestra "
                       "codificada a mano y no excluidos. Clasificación del modelo final (ensamble mmBERT, 3 semillas).",
        "n": int(len(c)),
        "categorias": [k for _, k in CATS],
        "dic": {"etapa": list(ETAPAS.values()), "partido": PARTIDOS, "alcance": list(ALCANCES.values()),
                "tipo": TIPOS_ANUNCIO, "mes": meses},
        "cat": c["mascara"].astype(int).tolist(),
        "etapa": ix("etapa_s", list(ETAPAS.values())),
        "partido": ix("party", PARTIDOS),
        "alcance": ix("alcance_s", list(ALCANCES.values())),
        "tipo": ix("tipo", TIPOS_ANUNCIO),
        "mes": ix("mes", meses),
        "gasto": [round(float(g), 2) for g in c["spend_usd"].fillna(0)],
    }


def correccion() -> dict:
    t = pd.read_csv(TEST, dtype={"id": str})
    rng = np.random.default_rng(SEMILLA)
    idx = [rng.integers(0, len(t), len(t)) for _ in range(B)]   # mismo remuestreo que prevalencia_corpus_corregida.py
    sal = {"descripcion": "Sensibilidad y especificidad del modelo final en test (n = 209, evaluado una sola vez) y "
                          f"{B:,} réplicas bootstrap del test (semilla {SEMILLA}). Prevalencia corregida: "
                          "(q + E - 1) / (S + E - 1), Rogan y Gladen (1978).".replace(",", "."),
           "n_test": int(len(t)), "categorias": {}}
    for col, k in CATS:
        y, p = t[f"true_{col}"].to_numpy(), t[f"pred_{col}"].to_numpy()

        def se(yy, pp):
            s = pp[yy == 1].mean() if (yy == 1).any() else np.nan
            e = 1 - pp[yy == 0].mean() if (yy == 0).any() else np.nan
            return s, e
        s, e = se(y, p)
        boot = np.array([se(y[i], p[i]) for i in idx])
        sal["categorias"][k] = {
            "sensibilidad": round(float(s), 4), "especificidad": round(float(e), 4),
            "soporte_test": int(y.sum()),
            "S": [None if np.isnan(v) else round(float(v), 4) for v in boot[:, 0]],
            "E": [None if np.isnan(v) else round(float(v), 4) for v in boot[:, 1]],
        }
    return sal


def _cuerpo(texto: str) -> str:
    """El cuerpo del anuncio, sin los rótulos que el pipeline agrega a la transcripción y al texto de la imagen."""
    partes = dict(re.findall(r"^(Texto del anuncio|Recuperación del texto en imagen|Transcripción del video): (.*)$",
                             texto or "", flags=re.M))
    t = partes.get("Texto del anuncio") or partes.get("Transcripción del video") or texto
    return re.sub(r"\s+", " ", t).strip()


def ejemplos(c: pd.DataFrame) -> dict:
    tx = pd.read_csv(TEXTO, dtype=str, keep_default_na=False, usecols=["id", "page_name", "texto_anuncio_completo"])
    tx = tx[tx["id"].isin(EJEMPLOS.values())].set_index("id")
    cc = c.set_index("id")
    sal = {}
    for k, i in EJEMPLOS.items():
        if i not in cc.index or i not in tx.index:
            raise SystemExit(f"El ejemplo de {k} ({i}) no está en el corpus analítico.")
        col = next(col for col, kk in CATS if kk == k)
        if int(cc.at[i, col]) != 1:
            raise SystemExit(f"El ejemplo de {k} ({i}) no tiene esa categoría en la clasificación vigente.")
        sal[k] = {"id": i, "texto": _cuerpo(tx.at[i, "texto_anuncio_completo"]), "cuenta": tx.at[i, "page_name"],
                  "partido": cc.at[i, "party"], "etapa": ETAPAS[cc.at[i, "stage"]],
                  "categorias": [kk for col2, kk in CATS if int(cc.at[i, col2]) == 1]}
    return sal


def _num(v):
    try:
        return None if v is None or v == "" else int(float(v))
    except (TypeError, ValueError):
        return None


def _medio_fb(t):
    return {"foto": "foto", "video": "video", "reel": "video", "enlace": "enlace", "texto": "texto"}.get(t or "", "otro")


def _medio_ig(t):
    return {"1": "foto", "2": "video", "8": "carrusel"}.get(str(t) if t is not None else "", "otro")


def _extracto(t: str | None) -> str:
    t = re.sub(r"\s+", " ", t or "").strip()
    return t if len(t) <= LARGO_EXTRACTO else t[:LARGO_EXTRACTO].rsplit(" ", 1)[0] + "…"


def publicaciones(c: pd.DataFrame) -> tuple[dict, list, dict, dict]:
    if not BASE_CAPTURA.exists():
        raise SystemExit(f"No está la base de la captura: {BASE_CAPTURA}")
    con = sqlite3.connect(f"file:{BASE_CAPTURA.as_posix()}?mode=ro", uri=True)   # solo lectura
    con.row_factory = sqlite3.Row
    nombres = {r["page_id"]: r["page_name"] for r in con.execute(
        "SELECT page_id, MAX(page_name) AS page_name FROM anuncios_biblioteca GROUP BY page_id") if r["page_name"]}
    nombres.update({r["page_id"]: r["page_name"] for r in con.execute(
        "SELECT page_id, page_name FROM paginas_biblioteca") if r["page_name"]})
    ultimo_vinculo = con.execute("SELECT MAX(calculado_ts) FROM vinculo_post_anuncio").fetchone()[0]
    ultima_captura = max(con.execute("SELECT MAX(capturado_ts) FROM publicaciones").fetchone()[0] or 0,
                         con.execute("SELECT MAX(capturado_ts) FROM publicaciones_ig").fetchone()[0] or 0)

    consultas = {
        "fb": """SELECT p.post_id AS id, p.page_id AS page_id, NULL AS perfil, p.creado AS fecha, p.texto AS texto,
                        p.tipo_medio AS medio, p.reacciones AS a, p.comentarios AS b, p.compartidos AS c, 0 AS ocultos,
                        v.ad_archive_id AS ad, v.confianza AS conf
                 FROM vinculo_post_anuncio v JOIN publicaciones p ON p.post_id = v.post_id
                 WHERE v.confianza IN ('alta','media') AND p.creado IS NOT NULL AND p.creado <> ''
                   AND substr(p.creado, 1, 10) BETWEEN ? AND ?""",
        "ig": """SELECT i.codigo AS id, v.page_id AS page_id, i.perfil AS perfil, i.creado AS fecha, i.texto AS texto,
                        i.tipo_medio AS medio, i.me_gusta AS a, i.comentarios AS b, COALESCE(i.reproducciones, i.vistas) AS c,
                        i.conteos_ocultos AS ocultos, v.ad_archive_id AS ad, v.confianza AS conf
                 FROM vinculo_ig_anuncio v JOIN publicaciones_ig i ON i.ig_id = v.ig_id
                 WHERE v.confianza IN ('alta','media') AND i.creado IS NOT NULL AND i.creado <> ''
                   AND i.codigo IS NOT NULL AND substr(i.creado, 1, 10) BETWEEN ? AND ?""",
    }
    cc = c.set_index("id")
    # anuncios del registro (13.310 de 2024 + los 8.158 de 2026 que se analizan): solo esos pueden aparecer en el sitio
    del_corpus = set(pd.read_csv(TEXTO, dtype=str, keep_default_na=False, usecols=["id"])["id"]) | set(c["id"])
    etapas, alcances = list(ETAPAS.values()), list(ALCANCES.values())
    posts = []
    seguro = set()   # (plataforma, anuncio) con vínculo de confianza alta
    for plat, sql in consultas.items():
        grupos: dict[str, dict] = {}
        for r in con.execute(sql, (DESDE, HASTA)):
            ad = str(r["ad"])
            if ad not in del_corpus:
                continue
            g = grupos.setdefault(r["id"], {"r": r, "ads": {}})
            g["ads"][ad] = r["conf"]
            if r["conf"] == "alta":
                seguro.add((plat, ad))
        for pid, g in grupos.items():
            r = g["r"]
            en_corpus = [a for a in g["ads"] if a in cc.index]
            fila = {
                "p": plat, "id": pid,
                "cuenta": (nombres.get(r["page_id"]) if plat == "fb" else None)
                          or (f"@{r['perfil']}" if r["perfil"] else nombres.get(r["page_id"], "")),
                "f": r["fecha"][:10],
                "m": _medio_fb(r["medio"]) if plat == "fb" else _medio_ig(r["medio"]),
                "t": _extracto(r["texto"]),
                # fb: reacciones, comentarios, compartidos · ig: me gusta, comentarios, reproducciones
                "n": [None if (plat == "ig" and r["ocultos"] in (1, "1") and k == "a") else _num(r[k]) for k in ("a", "b", "c")],
                "v": "seguro" if "alta" in g["ads"].values() else "probable",
                "ads": sorted(g["ads"]),
                "na": len(g["ads"]),      # anuncios del registro (13.310) que impulsaron la publicación
                "nc": len(en_corpus),   # anuncios del corpus analítico (N = 11.871) que impulsaron la publicación
            }
            if en_corpus:
                sub = cc.loc[en_corpus]
                fila["partido"] = PARTIDOS.index(Counter(sub["party"]).most_common(1)[0][0])
                fila["etapa"] = etapas.index(ETAPAS[Counter(sub["stage"]).most_common(1)[0][0]])
                fila["alcance"] = alcances.index(ALCANCES[Counter(sub["reach"]).most_common(1)[0][0]])
                fila["cat"] = int(np.bitwise_or.reduce(sub["mascara"].astype(int).to_numpy()))
                fila["gasto"] = round(float(sub["spend_usd"].fillna(0).sum()), 2)
            posts.append(fila)
    con.close()
    posts.sort(key=lambda x: (x["f"], x["p"], x["id"]))
    # índice anuncio -> [publicación de Facebook, publicación de Instagram] (posiciones en `publicaciones`)
    por_anuncio: dict[str, list] = {}
    for i, p in enumerate(posts):
        for a in p.pop("ads"):
            por_anuncio.setdefault(a, [None, None])[0 if p["p"] == "fb" else 1] = i
    # cobertura sobre el corpus analítico: un registro por anuncio vinculado
    anuncios = []
    for a, (fb, ig) in por_anuncio.items():
        if a in cc.index:
            r = cc.loc[a]
            plataformas = (int(fb is not None) + 2 * int(ig is not None)
                           + 4 * int(("fb", a) in seguro) + 8 * int(("ig", a) in seguro))
            anuncios.append([plataformas, etapas.index(ETAPAS[r["stage"]]),
                             PARTIDOS.index(r["party"]), alcances.index(ALCANCES[r["reach"]]),
                             TIPOS_ANUNCIO.index(r["tipo"]), int(r["mascara"])])
    textos = [p.pop("t") for p in posts]
    principal = {
        "descripcion": "Publicaciones de Facebook e Instagram que impulsaron anuncios del corpus, según un vínculo "
                       "inferido por texto (misma cuenta, mismo texto, fechas compatibles). Solo vínculos seguros "
                       "(coincidencia única) o probables (varias candidatas resueltas por fecha), dentro del período "
                       f"{DESDE} → {HASTA}. Los contadores son los visibles al capturar la publicación: suman "
                       "interacción orgánica y paga.",
        "periodo": [DESDE, HASTA],
        "contadores": {"fb": ["reacciones", "comentarios", "compartidos"], "ig": ["me_gusta", "comentarios", "reproducciones"]},
        "vinculo_calculado": dt.datetime.fromtimestamp(ultimo_vinculo).strftime("%Y-%m-%d") if ultimo_vinculo else None,
        "captura_hasta": dt.datetime.fromtimestamp(ultima_captura).strftime("%Y-%m-%d") if ultima_captura else None,
        "dic": {"etapa": etapas, "partido": PARTIDOS, "alcance": alcances, "tipo": TIPOS_ANUNCIO},
        "publicaciones": posts,
        # [plataformas (bits: 1 fb, 2 ig, 4 fb con vínculo seguro, 8 ig con vínculo seguro), etapa, partido, alcance, tipo, máscara]
        "anuncios_corpus": anuncios,
    }
    nivel = {}
    for plat, a in seguro:
        nivel[a] = nivel.get(a, 0) | (1 if plat == "fb" else 2)
    return principal, textos, por_anuncio, nivel


def _lista(txt: str) -> list:
    try:
        v = ast.literal_eval(txt) if txt else []
        return v if isinstance(v, list) else []
    except (ValueError, SyntaxError):
        return []


def _norm(t: str) -> str:
    t = unicodedata.normalize("NFD", t.lower())
    return re.sub(r"\s+", " ", "".join(ch for ch in t if not unicodedata.combining(ch))).strip()


DEPTOS = {"AR": "Artigas", "CA": "Canelones", "CL": "Cerro Largo", "CO": "Colonia", "DU": "Durazno", "FD": "Florida",
          "FS": "Flores", "LA": "Lavalleja", "MA": "Maldonado", "MO": "Montevideo", "PA": "Paysandú", "RN": "Río Negro",
          "RO": "Rocha", "RV": "Rivera", "SA": "Salto", "SJ": "San José", "SO": "Soriano", "TA": "Tacuarembó",
          "TT": "Treinta y Tres"}
EDADES = ["13-17", "18-24", "25-34", "35-44", "45-54", "55-64", "65+"]


def anuncios_2026(c: pd.DataFrame) -> pd.DataFrame:
    """Los 8.158 anuncios de la descarga de 2026 con las mismas columnas que v4.1 usa el registro.

    Partido, etapa y gasto en dólares salen del corpus integrado (los mismos que la tesis v24); el resto, de la descarga
    por página (ampliacion_final.csv, con las correcciones de Juan) o de la de las páginas nuevas (jsonl de la API).
    Demografía y regiones: de la descarga completa de la API (las páginas nuevas no las tienen)."""
    nuevos = c[c["origen"] != "corpus 2024"].set_index("id")
    a = pd.read_csv(AMP_FINAL, dtype=str, keep_default_na=False).set_index("id")
    o = pd.read_csv(AMP_OCR, dtype=str, keep_default_na=False, usecols=["id", "texto_cuerpo_api", "texto_ocr_paddle"]).set_index("id")
    p = pd.read_csv(PAG_NUEVAS, dtype=str, keep_default_na=False).set_index("id")
    jl = {x["id"]: x for x in map(json.loads, PAG_NUEVAS_API.read_text(encoding="utf-8").splitlines()) if x}
    api = pd.read_csv(API_COMPLETA, dtype=str, keep_default_na=False,
                      usecols=["id", "publisher_platforms", "demographic_distribution", "delivery_by_region", "bylines"]).set_index("id")
    filas = []
    for i, r in nuevos.iterrows():
        f = {"id": i, "page_id": r["page_id"], "page_name": r["page_name"], "ad_delivery_start_time": str(r["inicio"])[:10],
             "part_org": r["party"], "tipo_eleccion": ETAPAS[r["stage"]], "promedio_gasto": r["spend_usd"],
             "texto_ocr_v4": "", "transcripcion_v4": ""}
        if i in a.index:
            x = a.loc[i]
            f.update(ad_delivery_stop_time=x["fin"][:10], spend_low=x["gasto_usd_bajo"], spend_upp=x["gasto_usd_alto"],
                     impressions_low=x["impresiones_bajo"], impressions_upp=x["impresiones_alto"],
                     departamento_nacional=x["departamento_nacional"], pre_pres=x["pre_pres"],
                     lista_sector_candidato=x["lista_sector_candidato"], texto_cuerpo_v4=o.at[i, "texto_cuerpo_api"],
                     texto_ocr_v4=o.at[i, "texto_ocr_paddle"])
            f["publisher_platforms"] = str([s.lower() for s in x["plataformas"].split("|") if s])
        else:
            x, j = p.loc[i], jl[i]
            s = j.get("spend") or {}
            lo, hi = float(s.get("lower_bound") or 0), float(s.get("upper_bound") or s.get("lower_bound") or 0)
            fac = float(r["spend_usd"]) / ((lo + hi) / 2) if lo + hi else 1.0
            im = j.get("impressions") or {}
            f.update(ad_delivery_stop_time=(j.get("ad_delivery_stop_time") or "")[:10], spend_low=lo * fac, spend_upp=hi * fac,
                     impressions_low=im.get("lower_bound", ""), impressions_upp=im.get("upper_bound", ""),
                     departamento_nacional=x["departamento_nacional"], pre_pres=x["pre_pres"],
                     lista_sector_candidato=x["lista_sector_candidato"],
                     texto_cuerpo_v4=" ".join(j.get("ad_creative_bodies") or j.get("ad_creative_link_titles") or []),
                     publisher_platforms=str(j.get("publisher_platforms") or []), bylines=j.get("bylines", ""))
        if i in api.index:
            f.update(demographic_distribution=api.at[i, "demographic_distribution"], delivery_by_region=api.at[i, "delivery_by_region"])
            f.setdefault("bylines", api.at[i, "bylines"])
            if not f.get("publisher_platforms") or f["publisher_platforms"] == "[]":
                f["publisher_platforms"] = api.at[i, "publisher_platforms"]
        filas.append(f)
    n = pd.DataFrame(filas).fillna("")
    for col in ("spend_low", "spend_upp", "promedio_gasto", "impressions_low", "impressions_upp"):
        n[col] = n[col].astype(str).replace({"nan": "", "None": ""})
    return n.astype(str)


def registro_sitio(c: pd.DataFrame, por_anuncio: dict, nivel: dict) -> tuple[dict, dict, list, dict, dict]:
    v24 = pd.read_csv(TEXTO, dtype=str, keep_default_na=False)
    v = pd.concat([v24, anuncios_2026(c)], ignore_index=True).fillna("")
    if not v["id"].is_unique:
        raise SystemExit("Hay anuncios repetidos entre la descarga de 2024 y la de 2026.")
    tp_viejo = pd.read_csv(TIPOS, dtype=str, keep_default_na=False, usecols=["id", "tipo"]).set_index("id")["tipo"].map(TIPO_VIEJO)
    tp = c.set_index("id")["tipo"].combine_first(tp_viejo)       # formato de la Biblioteca si está en el corpus integrado
    crudo = pd.read_csv(CRUDO, dtype=str, keep_default_na=False, usecols=["id", "currency", "spend_low", "spend_upp"]).set_index("id")
    masc = c.set_index("id")["mascara"].astype(int)
    v = v.sort_values(["ad_delivery_start_time", "id"]).reset_index(drop=True)

    def num(col):
        return pd.to_numeric(v[col], errors="coerce")

    # Gasto: rango y punto medio en dólares; los de 2024 se controlan contra la descarga original
    glow, gupp, g = num("spend_low"), num("spend_upp"), num("promedio_gasto")
    de_2024 = v["id"].isin(crudo.index).to_numpy()
    cr = crudo.reindex(v["id"])
    cambio = np.where(cr["currency"].to_numpy() == "UYU", num("dolar_prom"), 1.0)
    esperado = pd.to_numeric(cr["spend_upp"], errors="coerce").to_numpy() / cambio
    ok = np.isclose(gupp.to_numpy(), esperado, rtol=0.02, atol=0.02) | np.isnan(esperado) | ~de_2024
    if (~ok).mean() > 0.005:
        raise SystemExit(f"El gasto de v4.1 no coincide con la descarga original convertida a dólares en {int((~ok).sum())} anuncios.")
    # Impresiones: punto medio; si el rango no tiene tope (un millón o más) se usa el mínimo
    ilow, iupp = num("impressions_low"), num("impressions_upp")
    imp = np.where(iupp.isna(), ilow, (ilow + iupp.fillna(0)) / 2)
    sin_impresiones = int(np.isnan(imp).sum())   # Meta no las informa para algunos anuncios de 2026
    imp = np.nan_to_num(imp)
    cuentas = sorted(set(zip(v["page_id"], v["page_name"])))
    ix_cuenta = {k: i for i, k in enumerate(cuentas)}
    no_candidato = {"", "Nacionales", "Internas", "Plebiscito", "Plebiscito de seguridad", *PARTIDOS}
    cand = ["" if x in no_candidato else x for x in v["pre_pres"]]
    dic_cand, dic_lista = sorted(set(cand)), sorted(set(v["lista_sector_candidato"]))
    deptos, etapas = ["Nacional"] + sorted(DEPTOS.values()), list(ETAPAS.values())
    partido = [p if p in PARTIDOS else "Otros" for p in v["part_org"]]
    ic, il = {k: i for i, k in enumerate(dic_cand)}, {k: i for i, k in enumerate(dic_lista)}
    reg = {
        "n": int(len(v)),
        "dic": {"cuenta": [list(k) for k in cuentas], "partido": PARTIDOS, "etapa": etapas, "depto": deptos,
                "tipo": TIPOS_ANUNCIO, "candidato": dic_cand, "lista": dic_lista},
        "id": v["id"].tolist(),
        "cuenta": [ix_cuenta[k] for k in zip(v["page_id"], v["page_name"])],
        "inicio": v["ad_delivery_start_time"].str[:10].tolist(),
        "fin": v["ad_delivery_stop_time"].str[:10].tolist(),
        "partido": [PARTIDOS.index(p) for p in partido],
        "etapa": [etapas.index(e) for e in v["tipo_eleccion"]],
        "depto": [deptos.index(DEPTOS.get(d, "Nacional")) for d in v["departamento_nacional"]],
        "tipo": [TIPOS_ANUNCIO.index(tp[i]) for i in v["id"]],
        "candidato": [ic[x] for x in cand],
        "lista": [il[x] for x in v["lista_sector_candidato"]],
        "glow": [round(float(x), 2) for x in glow],
        "gupp": [round(float(x), 2) for x in gupp],
        "gasto": [round(float(x), 4) for x in g],
        "ilow": [0 if np.isnan(x) else int(x) for x in ilow],
        "iupp": [None if np.isnan(x) else int(x) for x in iupp],
        "imp": [float(x) for x in imp],
        "red": [int("facebook" in p) + 2 * int("instagram" in p) for p in v["publisher_platforms"]],
        "mask": [int(masc.get(i, -1)) for i in v["id"]],     # -1 = sin clasificación
        "fb": [(por_anuncio.get(i) or [None, None])[0] for i in v["id"]],
        "ig": [(por_anuncio.get(i) or [None, None])[1] for i in v["id"]],
        "nivel": [nivel.get(i, 0) for i in v["id"]],          # bits: 1 fb seguro, 2 ig seguro
    }
    demo, partes, busq = [], {}, []
    fuera = Counter()
    for r in v.itertuples(index=False):
        fila = [0.0] * 14
        for d in _lista(r.demographic_distribution):
            if d.get("age") not in EDADES:
                continue
            j, pct = EDADES.index(d["age"]) * 2, float(d["percentage"])
            if d["gender"] == "female":
                fila[j] += pct
            elif d["gender"] == "male":
                fila[j + 1] += pct
            else:                                              # género desconocido: mitad y mitad
                fila[j] += pct / 2
                fila[j + 1] += pct / 2
        fila = [int(round(x * 10000)) for x in fila]
        hay = any(fila)
        demo.append(fila if hay else None)
        por_depto = {}
        for d in _lista(r.delivery_by_region):
            nom = d.get("region", "").replace(" Department", "")
            if nom in DEPTOS.values():
                por_depto[nom] = int(round(float(d["percentage"]) * 10000))
            else:
                fuera[nom] += 1
        det = {k: x for k, x in {"c": r.texto_cuerpo_v4, "o": r.texto_ocr_v4, "t": r.transcripcion_v4, "b": r.bylines}.items() if x}
        if hay:
            det["d"] = fila
        if por_depto:
            det["r"] = por_depto
        partes.setdefault(f"{int(r.id[-6:]) % 100:02d}", {})[r.id] = det
        busq.append(_norm(" ".join(x for x in (r.texto_cuerpo_v4, r.texto_ocr_v4, r.transcripcion_v4) if x))[:1500])
    print("  regiones de Meta que no son uno de los 19 departamentos (no se muestran):", dict(fuera.most_common(5)))
    videos = set(c.loc[c["tipo"] == "video", "id"])
    control = {"anuncios": reg["n"], "gasto_usd": round(float(g.sum())), "impresiones": int(imp.sum()),
               "impresiones_sin_tope": int((iupp.isna() & ilow.notna()).sum()), "sin_impresiones": sin_impresiones, "cuentas": int(v["page_id"].nunique()),
               "gasto_distinto_del_crudo": int((~ok).sum()),
               "tipos": dict(Counter(tp[i] for i in v["id"])), "etapas": dict(Counter(v["tipo_eleccion"])),
               "videos_clasificados": len(videos),
               "videos_clasificados_sin_transcripcion": int((v.loc[v["id"].isin(videos), "transcripcion_v4"].str.strip() == "").sum())}
    return reg, partes, busq, {"edades": EDADES, "valores": demo}, control


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    c = cargar_corpus()
    print("Escribiendo:")
    cl = clasificacion(c)
    _escribir(SALIDA_P / "clasificacion.json", cl)
    _escribir(SALIDA_P / "correccion.json", correccion())
    _escribir(SALIDA_P / "ejemplos.json", ejemplos(c), indent=1)
    pub, textos, por_anuncio, nivel = publicaciones(c)
    _escribir(SALIDA_P / "publicaciones.json", pub)
    _escribir(SALIDA_P / "publicaciones_textos.json", textos)
    reg, partes, busq, demo, control = registro_sitio(c, por_anuncio, nivel)
    _escribir(SALIDA_P / "registro.json", reg)
    _escribir(SALIDA_P / "busqueda.json", busq)
    _escribir(SALIDA_P / "demografia.json", demo)
    (SALIDA_P / "anuncios").mkdir(parents=True, exist_ok=True)
    for k, d in sorted(partes.items()):
        (SALIDA_P / "anuncios" / f"{k}.json").write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    n_fb = sum(1 for p in pub["publicaciones"] if p["p"] == "fb")
    meta = {"generado": dt.datetime.now().isoformat(timespec="seconds"),
            "clasificacion": {"n": cl["n"], "fecha_datos": _fecha_archivo(CORPUS), "etapas": dict(Counter(c["etapa_s"]))},
            "registro": control,
            "publicaciones": {"vinculo_calculado": pub["vinculo_calculado"], "captura_hasta": pub["captura_hasta"],
                              "publicaciones_fb": n_fb, "publicaciones_ig": len(pub["publicaciones"]) - n_fb,
                              "anuncios_corpus_vinculados": len(pub["anuncios_corpus"])}}
    _escribir(SALIDA_P / "meta.json", meta, indent=1)
    print(json.dumps(meta, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()

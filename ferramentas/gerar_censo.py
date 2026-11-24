"""UP! Urban Planning — GERA dados/<cidade>/censo/ a partir dos setores censitários do IBGE (2010 e 2022), para a aba PERFIL
POPULACIONAL (abas/populacao): os polígonos dos setores com os dados do Universo por setor, em WGS84 e simplificados.

Origem: o GeoPackage da análise do censo (camadas setores_2010 e setores_2022, já com os dados da planilha
MS-CGR_BASE_2010_2022.xlsx unidos pelo CD_SETOR). Valor vazio = sigilo do IBGE (X): fica fora das somas.
Cada ano vira dados/<cidade>/censo/SETORES_<ano>.js com CENSO_SETORES(ano, {campos, features}); features[i].properties.a =
valores na ordem de "campos" (o primeiro é o CD_SETOR).

Uso:  python ferramentas/gerar_censo.py [GeoPackage]
      (padrão: J:\\JSK\\GEO\\02_VETORES\\IBGE\\CENSO\\_ANALISE\\MS-CGR\\02_VETORIAL\\MS-CGR_SETORES.gpkg)
Requer: geopandas
"""
import json
import math
import sys
from pathlib import Path

import geopandas as gpd
from shapely.geometry import mapping

CIDADE = 'campo_grande'
ORIGEM = Path(sys.argv[1] if len(sys.argv) > 1 else r'J:\JSK\GEO\02_VETORES\IBGE\CENSO\_ANALISE\MS-CGR\02_VETORIAL\MS-CGR_SETORES.gpkg')
DESTINO = Path(__file__).resolve().parent.parent / 'dados' / CIDADE / 'censo'
UTM, TOLERANCIA, CASAS = 31981, 1.0, 6           # simplificação em metros (UTM 21S); 6 casas ~0,1 m
# Universo (contagem por setor): os mesmos campos nos dois anos (dicionário da planilha, aba DICIONARIO)
CAMPOS = ['CD_SETOR', 'AREA_HA', 'POP_T', 'POP_H', 'POP_M',
          'T_00_04', 'T_05_09', 'T_10_14', 'T_15_19', 'T_20_24', 'T_25_29', 'T_30_39', 'T_40_49', 'T_50_59', 'T_60_69', 'T_70+',
          'MOR_DPPO', 'DPPO', 'DPP_VAGO', 'DPP_USO_OCASIONAL', 'DOM_PART', 'DPPO_CASA', 'DPPO_CASA_VILA_COND', 'DPPO_APARTAMENTO',
          'RESP_DPPO', 'MEDIA_REND_RESP']


def valor(v):
    if v is None or (isinstance(v, float) and math.isnan(v)):
        return None                                      # sigilo (X) ou sem dado
    if isinstance(v, str):
        return v
    return int(v) if float(v).is_integer() else round(float(v), 4)


def arredonda(c):
    return [arredonda(x) for x in c] if isinstance(c[0], (list, tuple)) else [round(c[0], CASAS), round(c[1], CASAS)]


def gerar(ano):
    g = gpd.read_file(ORIGEM, layer=f'setores_{ano}')
    g['geometry'] = g.geometry.to_crs(UTM).simplify(TOLERANCIA, preserve_topology=True).to_crs(4326)
    feicoes = []
    for _, linha in g.iterrows():
        geo = mapping(linha.geometry)
        feicoes.append({'type': 'Feature', 'properties': {'a': [str(linha['CD_SETOR'])] + [valor(linha[c]) for c in CAMPOS[1:]]},
                        'geometry': {'type': geo['type'], 'coordinates': arredonda(geo['coordinates'])}})
    dados = {'campos': CAMPOS, 'features': feicoes}
    texto = (f'/* GERADO por ferramentas/gerar_censo.py: não editar à mão. Setores censitários {ano} (IBGE, Universo), '
             f'{len(feicoes)} setores; valor null = sigilo (X). */\n\'use strict\';\n'
             f'CENSO_SETORES({json.dumps(str(ano))}, {json.dumps(dados, ensure_ascii=False, separators=(",", ":"))});\n')
    arq = DESTINO / f'SETORES_{ano}.js'
    arq.write_text(texto, encoding='utf-8', newline='\n')
    pop = sum(f['properties']['a'][CAMPOS.index('POP_T')] or 0 for f in feicoes)
    print(f'  {arq.name}: {len(feicoes)} setores, população {pop:,}, {arq.stat().st_size / 1e6:.2f} MB')


if __name__ == '__main__':
    DESTINO.mkdir(parents=True, exist_ok=True)
    for ano in (2010, 2022):
        gerar(ano)

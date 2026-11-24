"""UP! Urban Planning — GERA dados/<cidade>/censo/ a partir dos setores censitários do IBGE (2010 e 2022), para a aba PERFIL
POPULACIONAL (abas/populacao): os polígonos dos setores com os dados do Universo por setor, em WGS84 e simplificados.

Origem: o GeoPackage da análise do censo (camadas setores_2010 e setores_2022, já com os dados da planilha
MS-CGR_BASE_2010_2022.xlsx unidos pelo CD_SETOR). Valor vazio = sigilo do IBGE (X): fica fora das somas.
Pirâmide etária (H_ e M_ por faixa) e os componentes da amostra (AM_*, da planilha MS-CGR_BASE_2010_2022) também.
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
import openpyxl
from shapely.geometry import mapping

CIDADE = 'campo_grande'
ORIGEM = Path(sys.argv[1] if len(sys.argv) > 1 else r'J:\JSK\GEO\02_VETORES\IBGE\CENSO\_ANALISE\MS-CGR\02_VETORIAL\MS-CGR_SETORES.gpkg')
PLANILHA = ORIGEM.parent.parent / '01_PLANILHAS' / 'MS-CGR_BASE_2010_2022.xlsx'      # componentes da amostra por setor (SAE)
DESTINO = Path(__file__).resolve().parent.parent / 'dados' / CIDADE / 'censo'
UTM, TOLERANCIA, CASAS = 31981, 1.0, 6           # simplificação em metros (UTM 21S); 6 casas ~0,1 m
# Universo (contagem por setor): os mesmos campos nos dois anos (dicionário da planilha, aba DICIONARIO); SITUACAO 1 a 3 = urbano
CAMPOS = ['CD_SETOR', 'SITUACAO', 'AREA_HA', 'POP_T', 'POP_H', 'POP_M',
          'T_00_04', 'T_05_09', 'T_10_14', 'T_15_19', 'T_20_24', 'T_25_29', 'T_30_39', 'T_40_49', 'T_50_59', 'T_60_69', 'T_70+',
          'MOR_DPPO', 'DPPO', 'DPP_VAGO', 'DPP_USO_OCASIONAL', 'DOM_PART', 'DPPO_CASA', 'DPPO_CASA_VILA_COND', 'DPPO_APARTAMENTO',
          'RESP_DPPO', 'MEDIA_REND_RESP']
FAIXAS = ['00_04', '05_09', '10_14', '15_19', '20_24', '25_29', '30_39', '40_49', '50_59', '60_69', '70+']
CAMPOS += [f'{s}_{f}' for s in 'HM' for f in FAIXAS]                 # pirâmide etária: homens e mulheres por faixa
# AMOSTRA (estimativas, aba AREA_DE_ESTUDO da planilha): cada item vira AM_<ITEM>_X (quantidade) e AM_<ITEM>_N (base); na área,
# o percentual é soma de X / soma de N. 2022: SAE_COMPONENTES (X e N por setor). 2010: posse e renda pelo Universo (contagens
# do setor / DPPO e rendimento total / moradores), instrução e estado conjugal pela SAE_COMPONENTES_2010
ITENS_AMOSTRA = ['POSSE_PROPRIO_QUITADO', 'POSSE_PROPRIO_PAGANDO', 'POSSE_ALUGADO', 'POSSE_CEDIDO', 'POSSE_OUTRA',
                 'INSTRUCAO_SEM_INSTR_FUND_INC', 'INSTRUCAO_FUND_COMP_MEDIO_INC', 'INSTRUCAO_MEDIO_COMP_SUP_INC', 'INSTRUCAO_SUPERIOR_COMP',
                 'CONJUGAL_VIVE_EM_UNIAO', 'CONJUGAL_NAO_VIVE_EM_UNIAO', 'RENDA_PC']
UNIVERSO_2010 = {'POSSE_PROPRIO_QUITADO': (['DPPO_PROPRIO_QUITADO'], 'DPPO'), 'POSSE_PROPRIO_PAGANDO': (['DPPO_PROPRIO_AQUISICAO'], 'DPPO'),
                 'POSSE_ALUGADO': (['DPPO_ALUGADO'], 'DPPO'), 'POSSE_CEDIDO': (['DPPO_CEDIDO_EMPREGADOR', 'DPPO_CEDIDO_OUTRA'], 'DPPO'),
                 'POSSE_OUTRA': (['DPPO_OUTRA_CONDICAO'], 'DPPO'), 'RENDA_PC': (['REND_DOM_DPP_TOTAL'], 'MOR_DPPO')}
CAMPOS += [f'AM_{i}_{k}' for i in ITENS_AMOSTRA for k in 'XN']


def componentes(aba):
    """{CD_SETOR: {coluna: valor}} da aba de componentes da amostra (X e N de cada item)"""
    ws = openpyxl.load_workbook(PLANILHA, read_only=True, data_only=True)[aba]
    linhas = ws.iter_rows(values_only=True)
    cab = next(linhas)
    return {str(r[0]): dict(zip(cab, r)) for r in linhas if r and r[0]}


def valor(v):
    if v is None or (isinstance(v, float) and math.isnan(v)):
        return None                                      # sigilo (X) ou sem dado
    if isinstance(v, str):
        return v
    return int(v) if float(v).is_integer() else round(float(v), 4)


def arredonda(c):
    return [arredonda(x) for x in c] if isinstance(c[0], (list, tuple)) else [round(c[0], CASAS), round(c[1], CASAS)]


def amostra(linha, sae, ano):
    """[X, N, X, N...] dos ITENS_AMOSTRA do setor (None: sem dado)"""
    comp = sae.get(str(linha['CD_SETOR']), {})
    saida = []
    for item in ITENS_AMOSTRA:
        if ano == 2010 and item in UNIVERSO_2010:
            xs, base = UNIVERSO_2010[item]
            x = None if any(valor(linha[c]) is None for c in xs) else sum(valor(linha[c]) for c in xs)
            saida += [x, valor(linha[base]) if x is not None else None]
        else:
            saida += [valor(comp.get(f'{item}_X')), valor(comp.get(f'{item}_N'))]
    return saida


def gerar(ano):
    g = gpd.read_file(ORIGEM, layer=f'setores_{ano}')
    sae = componentes('SAE_COMPONENTES' if ano == 2022 else 'SAE_COMPONENTES_2010')
    universo = [c for c in CAMPOS if not c.startswith('AM_')]
    g['geometry'] = g.geometry.to_crs(UTM).simplify(TOLERANCIA, preserve_topology=True).to_crs(4326)
    feicoes = []
    for _, linha in g.iterrows():
        geo = mapping(linha.geometry)
        feicoes.append({'type': 'Feature', 'properties': {'a': [str(linha['CD_SETOR'])] + [valor(linha[c]) for c in universo[1:]] + amostra(linha, sae, ano)},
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

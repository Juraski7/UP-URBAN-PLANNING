"""UP! Urban Planning — GERA camadas/<cidade>/ a partir do projeto QGIS e dos shapefiles da cidade (camadas do mapa do
Imóvel / Visualizador e quadro INSERÇÃO DO IMÓVEL - PDDUA + LOUOS).

• Árvore: a do projeto QGIS (_CAMPO_GRANDE.qgz): grupos, ordem e nomes das camadas. Camadas de fundo (Google), vazias
  ou só de apoio (FUNDO, EMPREENDIMENTOS) ficam de fora.
• Simbologia: a do .sld de cada shapefile (regras por atributo, preenchimento, contorno, tracejado, hachura, símbolos de
  ponto); a opacidade da camada vem do projeto QGIS (o SLD não a guarda).
• Cada camada vira camadas/<cidade>/<CHAVE>.js com CAMADA(chave, geojson) em WGS84, simplificado em metros (UTM 21S).
  Camada grande (lotes, imóveis, curvas de nível, redes...) vira LADRILHOS: camadas/<cidade>/ladrilhos/<CHAVE>/<i>_<j>.js,
  com CAMADA_LADRILHO(chave, id, geojson); o mapa só baixa os ladrilhos da área visível, a partir de um zoom.
• Feição: properties.s = regra do SLD (quando há mais de uma), a = valores dos campos (lista "campos" do índice),
  r = rótulo no quadro INSERÇÃO DO IMÓVEL, k = número da feição (polígono repetido em mais de um ladrilho).
• camadas/<cidade>/indice.js: CAMADAS_ARVORE (grupos e camadas, com estilo, campos e ladrilhos; CONJUNTOS: várias
  camadas numa linha só da árvore, como polígonos e pontos da mesma lei).

Uso:  python ferramentas/gerar_camadas.py [pasta dos shapefiles] [--tudo]      (padrão: J:\\JSK\\GEO\\JSK\\MS_CGR)
      Ladrilhos de shapefile que não mudou desde a última geração são reaproveitados; --tudo gera todos de novo.
Requer: geopandas, shapely
"""
import json
import time
import math
import re
import shutil
import sys
import warnings
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

import geopandas as gpd
from shapely.geometry import box, mapping
from shapely.ops import unary_union
from shapely.validation import make_valid

warnings.filterwarnings('ignore')

CIDADE = 'campo_grande'
ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
ORIGEM = Path(ARGS[0] if ARGS else r'J:\JSK\GEO\JSK\MS_CGR')
PROJETO_QGIS = ORIGEM / '_CAMPO_GRANDE.qgz'
DESTINO = Path(__file__).resolve().parent.parent / 'camadas' / CIDADE
UTM = 31981              # SIRGAS 2000 / UTM 21S: a simplificação é feita em metros
CASAS = 6                # casas decimais das coordenadas (~0,1 m)
LIMITE_ARQUIVO = 5_000_000     # bytes: acima disso a camada vira ladrilhos (polígonos: só se forem muitos, ver gerar_camada)

FORA = {'CGR_XXX_FUNDO', 'CGR_ANL_EMPREENDIMENTOS'}           # apoio do QGIS / camada vazia
# tolerância de simplificação (m); padrão 0,2
TOLERANCIA = {'CGR_HIPSO_CN_RUR': 1.0, 'CGR_HIPSO_CN_URB_INTERMED': 0.5, 'CGR_HIPSO_CN_URB_MESTRA': 0.5,
              'CGR_ZEE_ANEXO_I': 1.0, 'CGR_ZEE_ANEXO_II': 3.0, 'CGR_PDDUA_MACROZONEAMENTO': 1.0,
              'CGR_APA_CEROULA_ZONEAMENTO': 1.0, 'CGR_APA_GUARIROBA_ZONEAMENTO': 1.0, 'CGR_APA_LAJEADO_ZONEAMENTO': 1.0,
              'CGR_LIM_LOTES': 0.05, 'CGR_LIM_IMOVEIS': 0.05}
# ladrilhos: lado (graus) e zoom mínimo do mapa para mostrar
LADRILHO = {'CGR_LIM_LOTES': (0.01, 16), 'CGR_LIM_IMOVEIS': (0.01, 16)}
LADRILHO_PADRAO = (0.02, 15)
# CONJUNTOS: camadas que aparecem numa linha só da árvore (ligam juntas); os pontos ficam por cima no mapa
CONJUNTOS = {'Transferência do Direito de Construir (Transferir)': ['CGR_PDDUA_TRANSFERENCIA_DIREITO_CONSTRUIR_TRANSFERIR_POLIGONO',
                                                                     'CGR_PDDUA_TRANSFERENCIA_DIREITO_CONSTRUIR_TRANSFERIR_PONTOS']}
# subgrupos do QGIS que viram um conjunto (polígonos e pontos da mesma zona numa linha só)
GRUPOS_CONJUNTO = {'Zona Especial de Interesse Cultural - ZEIC'}
# nomes do QGIS que são só o nome do arquivo
NOMES = {'CGR_LOUOS_HIERARQUIZACAO_VIARIA': 'Hierarquização Viária', 'CGR_EQP_PRACAS': 'Praças', 'CGR_EQP_SAUDE': 'Saúde',
         'CGR_EQP_ACADEMIAS': 'Academias ao Ar Livre', 'CGR_EQP_ESCOLA_MUNICIPAL': 'Escolas Municipais',
         'CGR_EQP_EMEIs': 'EMEIs', 'CGR_EQP_ASSISTENCIA_SOCIAL': 'Assistência Social', 'CGR_EQP_PARQUES': 'Parques'}
# campos de cada camada no clique (padrão: todos, como na tabela de atributos do QGIS, menos os técnicos).
# Redes: o único campo é o mesmo nome em todas as feições (fica de fora: são 100 mil linhas)
CAMPOS = {'CGR_SAN_REDE_AGUA': [], 'CGR_SAN_REDE_ESGOTO': []}
# FICHA da feição (clique no mapa). Nome de cada campo na tela (o .dbf corta em 10 letras e o projeto QGIS não tem
# apelidos); vale para todas as camadas que têm o campo. Campo sem nome aqui aparece como está no shapefile
ROTULOS_CAMPO = {
    'PROPRIETAR': 'Proprietário', 'D_MEDIA': 'Largura do viário (muro a muro)', 'VR_AVAL': 'Valor do imóvel (IPTU)',
    'INSCRICAO': 'Inscrição imobiliária', 'INSC_ANT': 'Inscrição anterior', 'INSC_PROV': 'Inscrição provável',
    'INSC_NIVEL': 'Nível da inscrição', 'SITUACAO': 'Situação', 'CONFERIR': 'A conferir',
    'MOTIVO': 'Motivo', 'PATRIMONIO': 'Patrimônio', 'TIPO_IMOVE': 'Tipo do imóvel', 'USOIMOVEL': 'Uso do imóvel',
    'ENDERECO': 'Endereço', 'COMPLEMENT': 'Complemento', 'END_CORRES': 'Endereço de correspondência',
    'QUADRA': 'Quadra', 'LOTE': 'Lote', 'BAIRRO': 'Bairro', 'REG_URB': 'Região urbana', 'REGIAO': 'Região urbana',
    'REGIAO_URB': 'Região urbana', 'ZONA_URBAN': 'Zona urbana', 'PARCEL': 'Parcelamento', 'PARCELAMEN': 'Parcelamento',
    'LOTEAMENTO': 'Loteamento', 'LOGRADOURO': 'Logradouro', 'PAVIMENTAC': 'Pavimento', 'X': 'X (UTM)', 'Y': 'Y (UTM)',
    'A_TERRENO': 'Área do terreno', 'A_LOTE': 'Área do lote', 'A_EDIFICAD': 'Área edificada', 'FRACAO_IDE': 'Fração ideal',
    'TESTADA': 'Testada', 'NRTESTADA': 'Nº de testadas', 'D_INICIO': 'Largura no início', 'D_MEIO': 'Largura no meio',
    'D_FIM': 'Largura no fim', 'TOPOGRAFIA': 'Topografia', 'PEDOLOGIA': 'Pedologia', 'TIPOLOTE': 'Tipo de lote',
    'CARACTLIMI': 'Limites do lote', 'VR_VENAL': 'Valor venal', 'VR_CONST': 'Valor da construção', 'IPTU_TOT': 'IPTU total',
    'CARNE': 'Carnê', 'DATAALTERA': 'Última alteração', 'REDEELETRI': 'Energia', 'COLETIVO': 'Ônibus',
    'MEIOFIO': 'Meio-fio', 'COLETALIXO': 'Coleta lixo', 'AGUA': 'Água', 'ESGOTO': 'Esgoto', 'ILUMPUBLIC': 'Iluminação',
    'CALCADA': 'Calçada', 'REDETELEFO': 'Telefone', 'LIMPEZA': 'Limpeza', 'ESCPOSTRFA': 'Educação/Saúde',   # infraestrutura: nomes curtos (selos em 4 colunas)
    'NOME': 'Nome', 'NOME_OF': 'Nome oficial', 'NOME_POP': 'Nome popular', 'nome': 'Nome', 'Name': 'Nome', 'DT_INAUG': 'Inauguração',
    'DATA': 'Data', 'LEGISLACAO': 'Legislação', 'ELEVACAO': 'Elevação', 'CARTORIO': 'Cartório', 'CATEGORIA': 'Categoria',
    'FICHA': 'Ficha', 'LEGENDA': 'Legenda', 'LOCAL': 'Local', 'VIA': 'Classe da via', 'Tipo': 'Tipo', 'Situacao': 'Situação',
    'linha': 'Linha', 'tripName': 'Itinerário', 'TRECHO': 'Trecho', 'DESCRICAO': 'Descrição', 'APA': 'APA', 'ZONA': 'Zona', 'zona': 'Zona',
    'RESIDENCIA': 'Residencial', 'VAREJISTA': 'Comércio varejista', 'ATACADISTA': 'Comércio atacadista', 'SERVICOS': 'Serviços',
    'INDUSTRIAL': 'Industrial', 'ESPECIAL': 'Especial', 'OCUPACAO': 'Taxa de ocupação', 'CAMin': 'CA mínimo', 'CAMIN': 'CA mínimo',
    'CABas': 'CA básico', 'CABAS': 'CA básico', 'CAMax': 'CA máximo', 'CAMAX': 'CA máximo', 'OO_T_DC': 'OODC / TDC',
    'AREA_M2': 'Área mínima do lote', 'AREA_M²': 'Área mínima do lote', 'ESQUINA_M': 'Testada mínima de esquina',
    'QUADRA_M': 'Testada mínima de meio de quadra', 'FRENTE': 'Recuo de frente', 'LAT_FUNDOS': 'Recuos laterais e fundos',
    'OO_T_DC_LF': 'Recuos laterais e fundos (OODC/TDC)', 'TRA_MIN': 'TRA mínima', 'FATOR_ALFA': 'Fator alfa (α)',
    'FATOR_BETA': 'Fator beta (β)', 'TX_PERMEAB': 'Taxa de permeabilidade mínima (%)', 'CRITICIDAD': 'Criticidade',
    'Bacia': 'Bacia', 'BACIA': 'Bacia', 'BACIAS': 'Bacia', 'SUB_BACIAS': 'Sub-bacia', 'HIDROGRAFI': 'Hidrografia',
    'SERV_OBRAS': 'Serviços e obras', 'PROBLEMAS': 'Problemas', 'UND_HOMOGE': 'Unidade homogênea', 'LITOLOGIA': 'Litologia',
    'NIVEL_DAGU': "Nível d'água", 'DECLIVIDAD': 'Declividade', 'GEOTECNIA': 'Geotecnia', 'HIDROGEOLO': 'Hidrogeologia',
    'REC_MINERA': 'Recursos minerais', 'CLASSIFICA': 'Classificação', 'compriment': 'Comprimento',
}
# seção da ficha de cada campo (na ordem de SECOES); campo sem seção: Outros
SECOES = ['Identificação', 'Localização', 'Áreas e medidas', 'Valores', 'Infraestrutura', 'Parâmetros urbanísticos', 'Meio físico', 'Legislação', 'Outros']
SECAO_CAMPO = {s: set(c.split()) for s, c in {
    'Identificação': 'INSCRICAO INSC_ANT INSC_PROV INSC_NIVEL PROPRIETAR PATRIMONIO SITUACAO CONFERIR MOTIVO TIPO_IMOVE USOIMOVEL '
                     'NOME NOME_OF NOME_POP nome Name CARTORIO CATEGORIA FICHA LEGENDA VIA CLASSIFICA Tipo Situacao linha tripName APA ZONA zona '
                     'DESCRICAO TRECHO DT_INAUG DATA',
    'Localização': 'ENDERECO COMPLEMENT QUADRA LOTE PARCEL PARCELAMEN LOTEAMENTO BAIRRO REG_URB REGIAO REGIAO_URB ZONA_URBAN LOCAL '
                   'LOGRADOURO END_CORRES X Y',
    'Áreas e medidas': 'A_TERRENO A_LOTE A_EDIFICAD FRACAO_IDE TESTADA NRTESTADA D_MEDIA D_INICIO D_MEIO D_FIM compriment ELEVACAO '
               'TOPOGRAFIA PEDOLOGIA TIPOLOTE CARACTLIMI',
    'Valores': 'VR_VENAL VR_CONST VR_AVAL IPTU_TOT CARNE DATAALTERA',
    'Infraestrutura': 'PAVIMENTAC REDEELETRI COLETIVO MEIOFIO COLETALIXO AGUA ESGOTO ILUMPUBLIC CALCADA REDETELEFO LIMPEZA ESCPOSTRFA',
    'Parâmetros urbanísticos': 'RESIDENCIA VAREJISTA ATACADISTA SERVICOS INDUSTRIAL ESPECIAL OCUPACAO CAMin CAMIN CABas CABAS CAMax CAMAX '
                               'OO_T_DC AREA_M2 AREA_M² ESQUINA_M QUADRA_M FRENTE LAT_FUNDOS OO_T_DC_LF TRA_MIN FATOR_ALFA FATOR_BETA TX_PERMEAB',
    'Meio físico': 'CRITICIDAD Bacia BACIA BACIAS SUB_BACIAS HIDROGRAFI SERV_OBRAS PROBLEMAS UND_HOMOGE LITOLOGIA NIVEL_DAGU DECLIVIDAD '
                   'GEOTECNIA HIDROGEOLO REC_MINERA',
    'Legislação': 'LEGISLACAO'}.items()}
# formato do valor: m2, m, rs (R$), sn (S/N vira ✓/✗), inscricao, data (AAAAMMDD), n0 / n2 (número com 0 ou 2 casas), fracao
FORMATO_CAMPO = {**{c: 'm2' for c in 'A_TERRENO A_LOTE A_EDIFICAD AREA_M2 AREA_M²'.split()},
                 **{c: 'm' for c in 'TESTADA D_MEDIA D_INICIO D_MEIO D_FIM compriment ESQUINA_M QUADRA_M'.split()},
                 **{c: 'rs' for c in 'VR_VENAL VR_CONST VR_AVAL IPTU_TOT RS_LOTE RS_EDIF RS_TOTAL'.split()},
                 **{c: 'sn' for c in SECAO_CAMPO['Infraestrutura']},
                 'A_ED_UH': 'm2', 'A_ED_TOT': 'm2', 'FRACAO': 'fracao',
                 'HAB_POR_DOM': 'n2', 'DENS_HAB_HA': 'n2', 'AREA_HA': 'n2', 'MEDIA_REND_RESP': 'rs', 'POP_T': 'n0', 'DPPO': 'n0', 'MOR_DPPO': 'n0',
                 'INSCRICAO': 'inscricao', 'INSC_ANT': 'inscricao', 'INSC_PROV': 'inscricao', 'DATAALTERA': 'data'}
# FICHA PRÓPRIA de uma camada (clique no mapa): seções, ordem e nomes dos campos; só estes campos vão para o mapa.
# Sobrepõe SECAO_CAMPO e ROTULOS_CAMPO. O código usa os campos pelo nome (abas/imovel/camadas.js: PROPRIETAR, INSCRICAO,
# ENDERECO, QUADRA, LOTE e BAIRRO preenchem a ficha do imóvel; QUADRA e LOTE dão o título "QD x LT y")
FICHA_CAMADA = {'CGR_LIM_IMOVEIS': [
    ('Identificação', [('PROPRIETAR', 'Proprietário'), ('INSCRICAO', 'Inscrição'), ('CODLOTE', 'Código imóvel'), ('CIB', 'CIB'),
                       ('MATRICULA', 'Matrícula/transcrição')]),
    ('Lote', [('A_TERRENO', 'Área terreno'), ('A_LOTE', 'Área lote'), ('A_ED_UH', 'Área edificada UH'), ('A_ED_TOT', 'Área edificada total'),
              ('FRACAO', 'Fração ideal'), ('USOIMOVEL', 'Uso e ocupação')]),
    ('Valores IPTU 2026', [('RS_LOTE', 'Valor do terreno'), ('RS_EDIF', 'Valor da edificação'), ('RS_TOTAL', 'Valor total')]),
    ('Endereço', [('ENDERECO', 'Endereço'), ('COMPLEMENT', 'Complemento'), ('QUADRA', 'Quadra'), ('LOTE', 'Lote'), ('PARCEL', 'Parcelamento'),
                  ('BAIRRO', 'Bairro'), ('REG_URB', 'Região urbana')]),
    ('Infraestrutura', [(c, ROTULOS_CAMPO[c]) for c in 'AGUA ESGOTO REDEELETRI ILUMPUBLIC REDETELEFO PAVIMENTAC MEIOFIO COLETALIXO LIMPEZA COLETIVO ESCPOSTRFA'.split()])]}
# campo que aparece na linha de outro (o complemento vai junto do endereço, quando houver)
JUNTAR_CAMPO = {'COMPLEMENT': 'ENDERECO'}
_SETOR = [('Setor censitário', [('CD_SETOR', 'Código do setor'), ('POP_T', 'População'), ('DPPO', 'Domicílios ocupados'), ('MOR_DPPO', 'Moradores em domicílios'),
                                ('HAB_POR_DOM', 'Habitantes por domicílio'), ('AREA_HA', 'Área (ha)'), ('DENS_HAB_HA', 'Densidade (hab/ha)'), ('MEDIA_REND_RESP', 'Renda média do responsável (R$ do censo)')])]
FICHA_CAMADA.update({'CGR_IBGE_SETORES_2010': _SETOR, 'CGR_IBGE_SETORES_2022': _SETOR})
# título da feição (cabeçalho da ficha e rótulo no mapa): o primeiro destes campos preenchido
CAMPOS_TITULO = 'NOME_POP NOME_OF NOME nome Name LOGRADOURO LOTEAMENTO LEGENDA CARTORIO linha VIA ZONA zona UND_HOMOGE CRITICIDAD SUB_BACIAS BACIA CLASSIFICA ELEVACAO BAIRRO CD_SETOR'.split()


def ficha(meta):
    """Nomes, seções, formatos e campos de título da ficha. Camada de zoneamento (tem RESIDENCIA): LOTEAMENTO e ELEVACAO
    são parâmetros (categoria de uso e índice de elevação), não o nome do loteamento nem a altitude"""
    campos = meta['campos']
    propria = FICHA_CAMADA.get('CGR_' + meta['chave'])
    if propria:
        sec = {c: s for s, cs in propria for c, _ in cs}
        rot = {c: r for _, cs in propria for c, r in cs}
        meta['rotulosCampos'] = [rot.get(c, ROTULOS_CAMPO.get(c, c)) for c in campos]
        meta['secoes'] = [sec.get(c, 'Outros') for c in campos]
        meta['ordemSecoes'] = [s for s, _ in propria]
        meta['formatos'] = [FORMATO_CAMPO.get(c, '') for c in campos]
        meta['camposTitulo'] = [campos.index(c) for c in CAMPOS_TITULO if c in campos]
        juntar = [campos.index(JUNTAR_CAMPO[c]) if JUNTAR_CAMPO.get(c) in campos else None for c in campos]
        if any(j is not None for j in juntar):
            meta['juntar'] = juntar                        # juntar[i] = campo em cuja linha o valor de i aparece
        return meta
    zona = 'RESIDENCIA' in campos
    def secao(c):
        if zona and c in ('LOTEAMENTO', 'ELEVACAO'):
            return 'Parâmetros urbanísticos'
        return next((s for s in SECOES if c in SECAO_CAMPO.get(s, ())), 'Outros')
    meta['rotulosCampos'] = [('Loteamento (categoria)' if c == 'LOTEAMENTO' else 'Índice de elevação') if zona and c in ('LOTEAMENTO', 'ELEVACAO')
                             else ROTULOS_CAMPO.get(c, c) for c in campos]
    meta['secoes'] = [secao(c) for c in campos]
    meta['formatos'] = [('' if zona else 'alt') if c == 'ELEVACAO' else FORMATO_CAMPO.get(c, '') for c in campos]
    meta['camposTitulo'] = [campos.index(c) for c in CAMPOS_TITULO if c in campos and not (zona and c in ('LOTEAMENTO', 'ELEVACAO'))]
    return meta


TECNICOS = re.compile(r'^(OBJECTID.*|FID|Shape_.*)$', re.I)


def sigla_final(nome):
    """'ZONA ESPECIAL DE INTERESSE SOCIAL 1 - ZEIS 1' -> 'ZEIS 1'"""
    m = re.search(r' - ([A-Z]+ ?\d*[A-Z]?)\s*$', str(nome))
    return m.group(1) if m else str(nome)


def rot_zeic(r):
    extra = re.search(r'\((ENTORNO|ROCIO)\)', str(r['NOME']))
    local = str(r.get('LOCAL') or '').strip()
    return sigla_final(r['NOME']) + (f' ({extra.group(1)})' if extra else '') + (f' — {local}' if local not in ('', '-', 'None') else '')


def rot_zeie(r):
    m = re.search(r'ECON[ÔO]MICO (?:DOS? |DAS? |DE )?(.*) - (ZEIE \d+)$', str(r['NOME']))
    return f'{m.group(2)} — {m.group(1)}' if m else r['NOME']


def rot_apa(r):
    return f"{r['APA']} — {r.get('ZONA') or r.get('zona')}"


# quadro INSERÇÃO DO IMÓVEL: camadas do grupo LOUOS + PLANO DIRETOR (menos as que já estão nas tabelas de zoneamento,
# pelo BAIRRO) e as APAs. Rótulo de cada feição no quadro; padrão: a sigla do NOME
FORA_DO_QUADRO = {'CGR_PDDUA_ZONAS_URBANAS', 'CGR_PDDUA_ZONAS_AMBIENTAIS', 'CGR_PDDUA_MACROZONAS_URBANA', 'CGR_PDDUA_MACROZONEAMENTO'}
QUADRO_EXTRA = {'CGR_APA_CEROULA_ZONEAMENTO', 'CGR_APA_GUARIROBA_ZONEAMENTO', 'CGR_APA_LAJEADO_ZONEAMENTO', 'CGR_LIM_ZONA_EXPANSAO_URBANA'}
ROTULO_QUADRO = {
    'CGR_LOUOS_HIERARQUIZACAO_VIARIA': lambda r: 'VIA ' + str(r['VIA']),
    'CGR_PDDUA_ZONAS_CENTRALIDADES': lambda r: 'ZONA DE CENTRALIDADE (ZC) — ' + str(r['NOME']).split(' - ', 1)[-1],
    'CGR_PDDUA_ZONAS_ESPECIAIS_INTERESSE_AMBIENTAL': lambda r: r['LEGENDA'],
    'CGR_PDDUA_ZONAS_ESPECIAIS_INTERESSE_CULTURAL_POLIGONO': rot_zeic,
    'CGR_PDDUA_ZONAS_ESPECIAIS_INTERESSE_CULTURAL_PONTOS': rot_zeic,
    'CGR_PDDUA_TRANSFERENCIA_DIREITO_CONSTRUIR_TRANSFERIR_PONTOS': rot_zeic,
    'CGR_PDDUA_ZONA_ESPECIAL_INTERESSE_ECONOMICO': rot_zeie,
    'CGR_APA_CEROULA_ZONEAMENTO': rot_apa, 'CGR_APA_GUARIROBA_ZONEAMENTO': rot_apa, 'CGR_APA_LAJEADO_ZONEAMENTO': rot_apa,
}

CABECALHO = '''/* GERADO por ferramentas/gerar_camadas.py: não editar à mão (rode o gerador de novo). {detalhe} */
'use strict';
'''
J = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))


# ============================== ÁRVORE DO PROJETO QGIS ==============================
def arvore_qgis():
    """[{grupo, itens}] | {arquivo, nome}, na ordem do painel de camadas do QGIS"""
    with zipfile.ZipFile(PROJETO_QGIS) as z:
        raiz = ET.fromstring(z.read(next(n for n in z.namelist() if n.endswith('.qgs'))))
    camadas = {}
    for m in raiz.iter('maplayer'):
        fonte = (m.findtext('datasource') or '').split('|')[0]
        if fonte.lower().endswith('.shp'):
            camadas[m.findtext('id')] = (Path(fonte).stem, float(m.findtext('layerOpacity') or 1))

    def ler(no):
        itens = []
        for c in no:
            if c.tag == 'layer-tree-group':
                filhos = ler(c)
                itens.append({'grupo': c.get('name'), 'itens': filhos})
            elif c.tag == 'layer-tree-layer' and c.get('id') in camadas:
                arquivo, opacidade = camadas[c.get('id')]
                if arquivo not in FORA:
                    itens.append({'arquivo': arquivo, 'nome': NOMES.get(arquivo, c.get('name')), 'opacidade': opacidade})
        return itens
    return ler(raiz.find('layer-tree-group'))


# ============================== SIMBOLOGIA (SLD) ==============================
SE, OGC = '{http://www.opengis.net/se}', '{http://www.opengis.net/ogc}'


def parametros(no):
    return {p.get('name'): (p.text or '').strip() for p in no.iter(SE + 'SvgParameter')} if no is not None else {}


def largura(v, padrao=1.0):
    try:
        return round(float(v), 2)
    except (TypeError, ValueError):
        return padrao


def simbolo(s):
    """Um símbolo do SLD -> {t: 'area'|'linha'|'ponto', ...} (cores em #rrggbb, larguras em px)"""
    tipo = s.tag.replace(SE, '')
    stroke, fill = parametros(s.find(f'.//{SE}Stroke')), parametros(s.find(f'.//{SE}Fill'))
    traco = {'cor': stroke.get('stroke'), 'larg': largura(stroke.get('stroke-width'))} if stroke.get('stroke') else None
    if traco and stroke.get('stroke-dasharray'):
        traco['tracejado'] = stroke['stroke-dasharray']
    if tipo == 'LineSymbolizer':
        return {'t': 'linha', **(traco or {'cor': '#000000', 'larg': 1})}
    marca = s.find(f'.//{SE}Mark')
    forma = (s.findtext(f'.//{SE}WellKnownName') or 'circle').strip()
    if tipo == 'PolygonSymbolizer':
        if s.find(f'.//{SE}GraphicFill') is not None:        # hachura (QGIS: linhas "horline" repetidas)
            mf = parametros(marca.find(f'{SE}Stroke')) if marca is not None else {}
            rot = ''.join(s.find(f'.//{SE}Rotation').itertext()).strip() if s.find(f'.//{SE}Rotation') is not None else 0
            return {'t': 'area', 'hachura': {'cor': mf.get('stroke', '#000000'), 'larg': largura(mf.get('stroke-width')),
                                             'passo': largura(s.findtext(f'.//{SE}Size'), 8), 'ang': largura(rot, 0)}}
        return {'t': 'area', 'preench': fill.get('fill'), 'contorno': traco}
    if tipo == 'PointSymbolizer':
        mf, ms = parametros(marca.find(f'{SE}Fill')) if marca is not None else {}, parametros(marca.find(f'{SE}Stroke')) if marca is not None else {}
        return {'t': 'ponto', 'forma': forma, 'preench': mf.get('fill'), 'cor': ms.get('stroke'),
                'larg': largura(ms.get('stroke-width')), 'tam': largura(s.findtext(f'.//{SE}Size'), 7)}
    return None                                              # TextSymbolizer (rótulos): fica de fora


# camada sem .sld: o estilo do projeto QGIS, transcrito
SEM_SLD = {'CGR_LIM_ZONA_EXPANSAO_URBANA': [{'titulo': '', 'campo': None, 'valor': None, 'simbolos': [
    {'t': 'area', 'hachura': {'cor': '#ffff00', 'larg': 1, 'passo': 10, 'ang': 45}},
    {'t': 'area', 'hachura': {'cor': '#ffff00', 'larg': 1, 'passo': 10, 'ang': -45}},
    {'t': 'area', 'preench': None, 'contorno': {'cor': '#ffff00', 'larg': 2}}]}]}


# GRUPOS FORA DO PROJETO QGIS (no fim da árvore), lidos de um GeoPackage: os setores censitários do IBGE (a mesma origem da aba
# Perfil Populacional, ferramentas/gerar_censo.py). FONTES_GPKG: arquivo -> (GeoPackage, camada); estilo em SEM_SLD
CENSO_GPKG = r'J:\JSK\GEO\02_VETORES\IBGE\CENSO\_ANALISE\MS-CGR\02_VETORIAL\MS-CGR_SETORES.gpkg'
FONTES_GPKG = {'CGR_IBGE_SETORES_2010': (CENSO_GPKG, 'setores_2010'), 'CGR_IBGE_SETORES_2022': (CENSO_GPKG, 'setores_2022')}
GRUPOS_EXTRA = [{'grupo': 'CENSO - IBGE', 'itens': [
    {'arquivo': 'CGR_IBGE_SETORES_2022', 'nome': 'Setores censitários 2022', 'opacidade': 1.0},
    {'arquivo': 'CGR_IBGE_SETORES_2010', 'nome': 'Setores censitários 2010', 'opacidade': 1.0}]}]
SEM_SLD.update({
    'CGR_IBGE_SETORES_2022': [{'titulo': '', 'campo': None, 'valor': None, 'simbolos': [{'t': 'area', 'preench': None, 'contorno': {'cor': '#000000', 'larg': 1.2}}]}],
    'CGR_IBGE_SETORES_2010': [{'titulo': '', 'campo': None, 'valor': None, 'simbolos': [{'t': 'area', 'preench': None, 'contorno': {'cor': '#f59e0b', 'larg': 1.2}}]}]})


# AJUSTES sobre o .sld, para enxergar melhor na tela (o QGIS fica como está)
def _logradouros(regras):
    for r in regras:
        for s in r['simbolos']:
            if s['t'] == 'linha':
                s['larg'] = 2.5
def _tdc_pontos(regras):                               # maior e com borda preta, como os pontos da ZEIC
    for r in regras:
        for s in r['simbolos']:
            if s['t'] == 'ponto':
                s.update({'tam': 14, 'cor': '#000000', 'larg': 1.5})
def _icone(simbolo, cor):                              # equipamentos: círculo cheio na cor, símbolo (Font Awesome) branco, borda branca
    def ajustar(regras):
        for r in regras:
            r['simbolos'] = [{'t': 'ponto', 'forma': 'icone', 'icone': simbolo, 'preench': cor, 'cor': '#ffffff', 'larg': 3, 'tam': 26}]
    return ajustar
AJUSTES_SIMBOLO = {'CGR_LIM_LOGRADOUROS': _logradouros, 'CGR_PDDUA_TRANSFERENCIA_DIREITO_CONSTRUIR_TRANSFERIR_PONTOS': _tdc_pontos,
                   'CGR_EQP_SAUDE': _icone('fa-plus', '#E31A1C'), 'CGR_EQP_ESCOLA_MUNICIPAL': _icone('fa-school', '#2563EB'),
                   'CGR_EQP_EMEIs': _icone('fa-school', '#16A34A'), 'CGR_EQP_PRACAS': _icone('fa-tree', '#166534'),
                   'CGR_EQP_ACADEMIAS': _icone('fa-dumbbell', '#EA580C'), 'CGR_EQP_ASSISTENCIA_SOCIAL': _icone('fa-hand-holding-heart', '#DB2777'),
                   'CGR_TRANSP_TERMINAIS': _icone('fa-bus', '#0F766E'), 'CGR_SAN_COLETA_LEV': _icone('fa-recycle', '#CA8A04')}


def regras_sld(arquivo):
    regras = _ler_sld(arquivo)
    if arquivo in AJUSTES_SIMBOLO:
        AJUSTES_SIMBOLO[arquivo](regras)
    return regras


def _ler_sld(arquivo):
    """[{titulo, campo, valor, simbolos}] na ordem do SLD; campo/valor None = regra sem filtro (todas as feições)"""
    if arquivo in SEM_SLD:
        return SEM_SLD[arquivo]
    if not (ORIGEM / f'{arquivo}.sld').exists():
        # shapefile exportado de novo sem o .sld: com uma regra só (sem filtro), vale o estilo da geração anterior
        ant = ANTERIOR.get(arquivo.removeprefix('CGR_'))
        if ant and len(ant.get('regras', [])) == 1:
            print(f'  AVISO {arquivo}: sem o .sld; mantido o estilo da geração anterior (exporte o .sld do QGIS para trocar)')
            return [{'titulo': ant['regras'][0]['titulo'], 'campo': None, 'valor': None, 'simbolos': ant['regras'][0]['simbolos']}]
        raise FileNotFoundError(f'{arquivo}.sld não encontrado em {ORIGEM}: exporte o estilo da camada no QGIS (Salvar estilo > SLD)')
    raiz = ET.parse(ORIGEM / f'{arquivo}.sld').getroot()
    regras = []
    for r in raiz.iter(SE + 'Rule'):
        f = r.find(f'{OGC}Filter/{OGC}PropertyIsEqualTo')
        regras.append({'titulo': (r.findtext(f'{SE}Description/{SE}Title') or r.findtext(f'{SE}Name') or '').strip(),
                       'campo': f.findtext(f'{OGC}PropertyName') if f is not None else None,
                       'valor': f.findtext(f'{OGC}Literal') if f is not None else None,
                       'simbolos': [x for x in map(simbolo, r) if x]})
    return [r for r in regras if r['simbolos']]


# ============================== GEOMETRIA ==============================
def arredondar(c):
    """Arredonda as coordenadas e tira pontos repetidos seguidos (o arredondamento junta vértices próximos)"""
    if isinstance(c[0], (int, float)):
        return [round(c[0], CASAS), round(c[1], CASAS)]
    if isinstance(c[0][0], (int, float)):
        pts = []
        for p in c:
            q = [round(p[0], CASAS), round(p[1], CASAS)]
            if not pts or q != pts[-1]:
                pts.append(q)
        return pts
    return [arredondar(x) for x in c]


def geometria(g):
    """GeoJSON da geometria; anéis com menos de 4 pontos e linhas com menos de 2 (degenerados pela simplificação) saem"""
    if g is None or g.is_empty:
        return None
    if g.geom_type == 'GeometryCollection':
        partes = [geometria(p) for p in g.geoms]
        partes = [p for p in partes if p]
        return partes[0] if len(partes) == 1 else None
    if g.geom_type not in ('Point', 'MultiPoint', 'LineString', 'MultiLineString', 'Polygon', 'MultiPolygon'):
        return None
    gj = mapping(g)
    gj = {'type': gj['type'], 'coordinates': arredondar(gj['coordinates'])}
    t = gj['type']
    if t == 'LineString':
        return gj if len(gj['coordinates']) >= 2 else None
    if t == 'MultiLineString':
        gj['coordinates'] = [l for l in gj['coordinates'] if len(l) >= 2]
        return gj if gj['coordinates'] else None
    if t == 'Polygon':
        gj['coordinates'] = [a for a in gj['coordinates'] if len(a) >= 4]
        return gj if gj['coordinates'] else None
    if t == 'MultiPolygon':
        polis = [[a for a in p if len(a) >= 4] for p in gj['coordinates']]
        gj['coordinates'] = [p for p in polis if p]
        return gj if gj['coordinates'] else None
    return gj


def so_poligonos(g):
    """make_valid pode devolver coleção (polígonos + linhas soltas): fica só a parte poligonal"""
    if g.geom_type in ('Polygon', 'MultiPolygon'):
        return g
    partes = [p for p in getattr(g, 'geoms', []) if p.geom_type in ('Polygon', 'MultiPolygon')]
    return unary_union(partes) if partes else None


def ler_shapefile(arquivo):
    g = gpd.read_file(FONTES_GPKG[arquivo][0], layer=FONTES_GPKG[arquivo][1]) if arquivo in FONTES_GPKG else gpd.read_file(ORIGEM / f'{arquivo}.shp')
    g = g.to_crs(UTM) if g.crs and g.crs.to_epsg() != UTM else g
    g = g[g.geometry.notna() & ~g.geometry.is_empty].copy()
    if g.geom_type.isin(['Polygon', 'MultiPolygon']).any():
        g['geometry'] = g.geometry.apply(lambda x: x if x.is_valid else so_poligonos(make_valid(x)))
        g = g[g.geometry.notna()].copy()
    if not g.geom_type.isin(['Point', 'MultiPoint']).all():
        g['geometry'] = g.geometry.simplify(TOLERANCIA.get(arquivo, 0.2), preserve_topology=True)
    return g.to_crs(4326)


def tipo_da_camada(g):
    if g.geom_type.isin(['Point', 'MultiPoint']).all():
        return 'ponto'
    return 'linha' if g.geom_type.isin(['LineString', 'MultiLineString']).all() else 'poligono'


def texto(v):
    if v is None or (isinstance(v, float) and math.isnan(v)):
        return ''
    s = str(v).strip()
    if s in ('None', 'nan', '-'):
        return ''
    return s[:-2] if re.fullmatch(r'-?\d+\.0', s) else s


# ============================== CAMADA ==============================
# campo do filtro do SLD com outro nome no shapefile (o QGIS cortou o nome ao exportar)
CAMPO_SLD = {'descriptio': 'descricao'}
normal = lambda s: re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', s)).strip().lower()     # sem <br>, espaços e maiúsculas


def regra_da_feicao(regras, linha, colunas):
    """Índice da regra do SLD que vale para a feição (filtro por atributo; campo e valor sem diferença de maiúsculas)"""
    for i, r in enumerate(regras):
        if r['campo'] is None:
            return i
        nome = r['campo'].lower()
        campo = colunas.get(nome) or colunas.get(CAMPO_SLD.get(nome, ''))
        if campo and normal(texto(linha[campo])) == normal(r['valor'] or ''):
            return i
    return None


ANTERIOR = {}                  # chave -> camada do indice.js anterior (reaproveita ladrilhos de shapefile que não mudou)


def ladrilhos_atuais(arquivo, chave):
    """Ladrilhos já gerados depois da última mudança do .shp/.dbf/.sld (lotes e imóveis levam minutos para gerar)"""
    ant, pasta = ANTERIOR.get(chave), DESTINO / 'ladrilhos' / chave
    if not ant or 'ladrilhos' not in ant or not pasta.exists() or '--tudo' in sys.argv:
        return None
    if arquivo in FICHA_CAMADA and set(ant.get('campos', [])) != {c for _, cs in FICHA_CAMADA[arquivo] for c, _ in cs}:
        return None                                          # a ficha própria mudou de campos: gera de novo
    fontes = [ORIGEM / f'{arquivo}{ext}' for ext in ('.shp', '.dbf', '.sld')]
    if max(f.stat().st_mtime for f in fontes if f.exists()) > pasta.stat().st_mtime:
        return None
    return ant


def gerar_camada(item, no_quadro):
    arquivo = item['arquivo']
    chave = arquivo.removeprefix('CGR_')
    pronta = ladrilhos_atuais(arquivo, chave)
    if pronta:
        print(f'  {chave:58} ladrilhos já gerados (sem mudança no shapefile)')
        if 'limites' not in pronta:                          # índices antigos: o retângulo vem dos ladrilhos
            p_ = pronta['ladrilhos']['passo']; ij = [tuple(map(int, s.split('_'))) for s in pronta['ladrilhos']['ids']]
            pronta['limites'] = [min(i for i, _ in ij) * p_ - 180, min(j for _, j in ij) * p_ - 90,
                                 (max(i for i, _ in ij) + 1) * p_ - 180, (max(j for _, j in ij) + 1) * p_ - 90]
        regras = [{'titulo': r['titulo'], 'simbolos': r['simbolos']} for r in regras_sld(arquivo)]
        versao = pronta.get('versao') or int((DESTINO / 'ladrilhos' / chave).stat().st_mtime)   # a dos ladrilhos reaproveitados
        return ficha({**pronta, 'rotulo': item['nome'], 'opacidade': item['opacidade'], 'regras': regras, 'versao': versao})
    g = ler_shapefile(arquivo)
    regras = regras_sld(arquivo)
    colunas = {c.lower(): c for c in g.columns if c != 'geometry'}
    if arquivo in FICHA_CAMADA:                              # ficha própria: só os campos dela, na ordem dela
        campos = [c for _, cs in FICHA_CAMADA[arquivo] for c, _ in cs if c in g.columns]
        faltam = [c for _, cs in FICHA_CAMADA[arquivo] for c, _ in cs if c not in g.columns]
        if faltam:
            print(f'  AVISO {arquivo}: campos da ficha que o shapefile não tem: {", ".join(faltam)}')
    else:
        campos = CAMPOS.get(arquivo, [c for c in g.columns if c != 'geometry' and not TECNICOS.match(c)])
    rotulo = ROTULO_QUADRO.get(arquivo, lambda r: sigla_final(r.get('NOME') or item['nome'].upper()))
    tipo = tipo_da_camada(g)
    feicoes, sem_regra = [], 0
    for k, (_, linha) in enumerate(g.iterrows()):
        geo = geometria(linha.geometry)
        if not geo:
            continue
        s = regra_da_feicao(regras, linha, colunas)
        if s is None:
            sem_regra += 1
            continue                                         # o QGIS também não desenha a feição sem regra
        p = {}
        if len(regras) > 1:
            p['s'] = s
        valores = [texto(linha[c]) for c in campos]
        if any(valores):
            p['a'] = valores
        if no_quadro:
            p['r'] = texto(rotulo(linha)) or item['nome'].upper()
        feicoes.append((k, linha.geometry, {'type': 'Feature', 'properties': p, 'geometry': geo}))

    meta = {'chave': chave, 'rotulo': item['nome'], 'tipo': tipo, 'opacidade': item['opacidade'], 'versao': int(time.time()),
            'regras': [{'titulo': r['titulo'], 'simbolos': r['simbolos']} for r in regras], 'campos': campos,
            'limites': [round(x, 5) for x in g.total_bounds]}
    ficha(meta)
    if no_quadro:
        meta['quadro'] = True
    tudo = {'type': 'FeatureCollection', 'features': [f for _, _, f in feicoes]}
    conteudo = CABECALHO.format(detalhe=f'{item["nome"]} ({arquivo})') + f'CAMADA({J(chave)}, {J(tudo)});\n'
    pasta_ladrilhos = DESTINO / 'ladrilhos' / chave
    # polígonos grandes e poucos (ex.: bacias) se repetiriam em muitos ladrilhos: ficam num arquivo só
    poucos = tipo == 'poligono' and len(feicoes) < 1000
    if arquivo not in LADRILHO and (poucos or len(conteudo.encode('utf-8')) <= LIMITE_ARQUIVO):
        if pasta_ladrilhos.exists():
            shutil.rmtree(pasta_ladrilhos)
        (DESTINO / f'{chave}.js').write_text(conteudo, encoding='utf-8', newline='\n')
        tamanho = len(conteudo.encode('utf-8'))
    else:
        meta['ladrilhos'] = gravar_ladrilhos(chave, arquivo, tipo, feicoes, pasta_ladrilhos)
        tamanho = sum(f.stat().st_size for f in pasta_ladrilhos.glob('*.js'))
    aviso = f'  ({sem_regra} sem regra no SLD)' if sem_regra else ''
    print(f'  {chave:58} {tipo:8} {len(feicoes):6} feições {tamanho / 1e6:7.2f} MB'
          + (f"  {len(meta['ladrilhos']['ids'])} ladrilhos" if 'ladrilhos' in meta else '') + aviso)
    return meta


def gravar_ladrilhos(chave, arquivo, tipo, feicoes, pasta):
    """Grade em graus (lng, lat) a partir de (-180, -90); linhas são cortadas na borda do ladrilho; polígono que
    atravessa a borda vai inteiro para cada ladrilho que toca (properties.k evita desenhá-lo duas vezes)"""
    passo, zoom = LADRILHO.get(arquivo, LADRILHO_PADRAO)
    # esvazia a pasta em vez de apagá-la: no Windows, a pasta aberta por outro programa (VS Code, Live Server) não pode ser
    # removida, e o rmtree parava a geração no meio, com os ladrilhos já apagados
    pasta.mkdir(parents=True, exist_ok=True)
    for f in pasta.glob('*.js'):
        f.unlink()
    grade = {}
    for k, geo_shp, f in feicoes:
        x0, y0, x1, y1 = geo_shp.bounds
        i0, i1 = math.floor((x0 + 180) / passo), math.floor((x1 + 180) / passo)
        j0, j1 = math.floor((y0 + 90) / passo), math.floor((y1 + 90) / passo)
        for i in range(i0, i1 + 1):
            for j in range(j0, j1 + 1):
                if tipo == 'linha' and (i0, j0) != (i1, j1):
                    corte = geometria(geo_shp.intersection(box(i * passo - 180, j * passo - 90, (i + 1) * passo - 180, (j + 1) * passo - 90)))
                    if corte:
                        grade.setdefault((i, j), []).append({**f, 'geometry': corte})
                elif tipo == 'ponto' or (i0, j0) == (i1, j1):
                    grade.setdefault((i, j), []).append(f)
                else:
                    if geo_shp.intersects(box(i * passo - 180, j * passo - 90, (i + 1) * passo - 180, (j + 1) * passo - 90)):
                        grade.setdefault((i, j), []).append({**f, 'properties': {**f['properties'], 'k': k}})
    for (i, j), lista in grade.items():
        id_ = f'{i}_{j}'
        (pasta / f'{id_}.js').write_text(
            f"CAMADA_LADRILHO({J(chave)},{J(id_)},{J({'type': 'FeatureCollection', 'features': lista})});\n",
            encoding='utf-8', newline='\n')
    return {'passo': passo, 'zoom': zoom, 'ids': sorted(f'{i}_{j}' for i, j in grade)}


def juntar_conjuntos(itens):
    """As camadas de um conjunto viram {conjunto: nome, itens: [...]}, no lugar da primeira delas (pontos por último)"""
    for nome, arquivos in CONJUNTOS.items():
        chaves = [a.removeprefix('CGR_') for a in arquivos]
        partes = [it for it in itens if it.get('chave') in chaves]
        if len(partes) < 2:
            continue
        pos = itens.index(partes[0])
        itens = [it for it in itens if it not in partes]
        itens.insert(pos, {'conjunto': nome, 'itens': sorted(partes, key=lambda c: c['tipo'] == 'ponto')})
    return itens


# BUSCA do Visualizador: nomes que dá para procurar na cidade inteira, sem baixar as camadas (camadas/<cidade>/busca.js):
# [nome, tipo, oeste, sul, leste, norte, camada]. Logradouros por nome + bairro (os trechos juntos), bairros, loteamentos, equipamentos
BUSCA = [('LIM_LOGRADOUROS', 'Logradouro', ['LOGRADOURO'], 'BAIRRO'), ('LIM_BAIRROS', 'Bairro', ['BAIRRO'], None),
         ('LIM_LOTEAMENTOS', 'Loteamento', ['LOTEAMENTO'], 'BAIRRO'), ('EQP_SAUDE', 'Saúde', ['NOME_POP', 'NOME_OF'], 'BAIRRO'),
         ('EQP_ESCOLA_MUNICIPAL', 'Escola municipal', ['NOME_POP', 'NOME_OF'], 'BAIRRO'), ('EQP_EMEIs', 'EMEI', ['NOME'], 'BAIRRO'),
         ('EQP_PRACAS', 'Praça', ['NOME_POP', 'NOME_OF'], 'BAIRRO'), ('EQP_PARQUES', 'Parque', ['NOME'], 'BAIRRO'),
         ('EQP_ACADEMIAS', 'Academia ao ar livre', ['NOME'], 'BAIRRO'), ('EQP_ASSISTENCIA_SOCIAL', 'Assistência social', ['NOME'], 'BAIRRO'),
         ('TRANSP_TERMINAIS', 'Terminal', ['NOME'], 'BAIRRO')]


def gerar_busca():
    def ler(arq):
        s = arq.read_text(encoding='utf-8')
        return json.loads(s[s.index('{'):s.rindex('}') + 1])['features']
    indice = json.loads((DESTINO / 'indice.js').read_text(encoding='utf-8').split('CAMADAS_ARVORE =', 1)[1].rstrip().rstrip(';'))
    def todas(it): return [x for i in it for x in (todas(i['itens']) if 'itens' in i else [i])]
    meta = {c['chave']: c for c in todas(indice)}
    nomes = {}
    for chave, tipo, campos_nome, campo_bairro in BUSCA:
        if chave not in meta:
            continue
        c = meta[chave]
        arqs = sorted((DESTINO / 'ladrilhos' / chave).glob('*.js')) if 'ladrilhos' in c else [DESTINO / f'{chave}.js']
        for arq in arqs:
            for f in ler(arq):
                a = f['properties'].get('a') or []
                val = lambda campo: a[c['campos'].index(campo)] if campo in c['campos'] and c['campos'].index(campo) < len(a) else ''
                nome = next((val(k) for k in campos_nome if val(k)), '')
                if not nome:
                    continue
                bairro = val(campo_bairro) if campo_bairro else ''
                xs, ys = [], []
                def v(co):
                    if isinstance(co[0], (int, float)): xs.append(co[0]); ys.append(co[1])
                    else: [v(x) for x in co]
                v(f['geometry']['coordinates'])
                k = (nome, tipo, bairro, chave)
                b = nomes.get(k)
                nomes[k] = [min(xs), min(ys), max(xs), max(ys)] if not b else [min(b[0], min(xs)), min(b[1], min(ys)), max(b[2], max(xs)), max(b[3], max(ys))]
    lista = [[n, tp + (' · ' + br if br else ''), *[round(x, 5) for x in b], ch] for (n, tp, br, ch), b in sorted(nomes.items())]
    (DESTINO / 'busca.js').write_text(CABECALHO.format(detalhe='Índice de busca do Visualizador: [nome, tipo, oeste, sul, leste, norte, camada].')
                                      + 'CAMADAS_BUSCA = ' + json.dumps(lista, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8', newline='\n')
    print(f'ok: busca.js ({len(lista)} nomes)')


def main():
    DESTINO.mkdir(parents=True, exist_ok=True)
    indice = DESTINO / 'indice.js'
    if indice.exists():                                      # para reaproveitar os ladrilhos
        txt = indice.read_text(encoding='utf-8')
        def guardar(itens):
            for it in itens:
                if 'itens' in it:
                    guardar(it['itens'])
                else:
                    ANTERIOR[it['chave']] = it
        guardar(json.loads(txt[txt.index('CAMADAS_ARVORE =') + 16:].rstrip().rstrip(';')))
    arvore = arvore_qgis() + [g for g in GRUPOS_EXTRA if all(Path(FONTES_GPKG[i['arquivo']][0]).exists() for i in g['itens'])]

    def montar(itens, grupo_quadro):
        saida = []
        for it in itens:
            if 'grupo' in it:
                filhos = montar(it['itens'], grupo_quadro or it['grupo'].upper().startswith('LOUOS'))
                if filhos and it['grupo'] in GRUPOS_CONJUNTO and all('chave' in f for f in filhos):
                    saida.append({'conjunto': it['grupo'], 'itens': sorted(filhos, key=lambda c: c['tipo'] == 'ponto')})
                elif filhos:
                    saida.append({'grupo': it['grupo'], 'itens': filhos})
                continue
            if it['arquivo'] not in FONTES_GPKG and not (ORIGEM / f"{it['arquivo']}.shp").exists():
                print(f"  ! {it['arquivo']}.shp não encontrado: fica de fora")
                continue
            quadro = (grupo_quadro and it['arquivo'] not in FORA_DO_QUADRO) or it['arquivo'] in QUADRO_EXTRA
            saida.append(gerar_camada(it, quadro))
        return juntar_conjuntos(saida)

    print(f'Camadas de {ORIGEM} -> {DESTINO}')
    resultado = montar(arvore, False)
    # tira os arquivos de camadas que saíram do projeto
    validas = set()
    def chaves(itens):
        for it in itens:
            if 'itens' in it:
                chaves(it['itens'])
            else:
                validas.add(it['chave'])
    chaves(resultado)
    for f in DESTINO.glob('*.js'):
        if f.stem not in ('indice', 'busca') and f.stem not in validas:
            f.unlink()
    pasta = DESTINO / 'ladrilhos'
    if pasta.exists():
        for d in pasta.iterdir():
            if d.stem not in validas:
                shutil.rmtree(d)
    (DESTINO / 'indice.js').write_text(
        CABECALHO.format(detalhe=f'Árvore de camadas do projeto QGIS {PROJETO_QGIS.name}; simbologia dos .sld.')
        + 'CAMADAS_ARVORE = ' + json.dumps(resultado, ensure_ascii=False, indent=1) + ';\n', encoding='utf-8', newline='\n')
    print('ok: indice.js')
    gerar_busca()


if __name__ == '__main__':
    main()

/* UP! Urban Planning — CONSULTAS às tabelas da lei, por bairro ou zona (ignorando acentos e maiúsculas)
   Usa as estruturas entregues pelos leitores da cidade (leis/<cidade>/tabelas.js). */
'use strict';

/* =========================================================
   CONSULTAS (por bairro ou zona, ignorando acentos e maiúsculas)
   ========================================================= */
/* Fora dos bairros (aba Imóvel: pela posição no mapa ou digitado no BAIRRO), no lugar do bairro e da região urbana:
   ZEU   = na Zona de Expansão Urbana: a linha própria dela nos Anexos 8.1 e 8.2 (usos, índices, lotes e recuos), sem as
           categorias marcadas (*) ("Na Zona de Expansão Urbana não serão permitidos");
   RURAL = fora dela: as categorias de uso da linha ZRural (Anexo 8.1); índices, lotes e recuos não têm linha rural */
const BAIRRO_ZEU = 'ZEU', BAIRRO_RURAL = 'RURAL';
const FORA_DOS_BAIRROS = { [BAIRRO_ZEU]: { zona: 'Zona de Expansão Urbana', sigla: 'ZEU' }, [BAIRRO_RURAL]: { zona: 'ZRural', sigla: 'ZONA RURAL' } };
const nomeForaDosBairros = s => Object.keys(FORA_DOS_BAIRROS).find(k => chave(k) === chave(s)) || null;
const bairroCanonico    = s => nomeForaDosBairros(s) || BAIRROS.find(n => chave(n) === chave(s)) || null;
const regiaoDaTabela    = buscaPor(REGIAO_DB);            // BAIRROS (coluna REGIAO_URBANA)
const regiaoDoBairro    = nome => nomeForaDosBairros(nome) ? { regiao: nomeForaDosBairros(nome) } : regiaoDaTabela(nome);
const zonaUrbana        = buscaPor(ZONA_DB);              // PDDUA_A6_ZONAS_URBANAS
const macrozonaDoBairro = buscaPor(MACROZONA_DB);         // PDDUA_A52_MACROZONA_URBANA
const zonaAmbiental     = buscaPor(ZONAS_AMBIENTAIS_DB);  // PDDUA_A7_ZONAS_AMBIENTAIS
const traDoBairro       = buscaPor(TRA_DB);               // PDDUA_A71_TRA
const usosDaTabela      = buscaPor(CATEGORIA_USO_DB);     // PDDUA_A81_CATEGORIA_USO
// na ZEU saem as categorias marcadas (*): a nota do Anexo 8.1 diz que nela "não serão permitidos" (na ZRural, são)
const usosDaZona = zona => {
    const u = usosDaTabela(zona);
    if (!u || chave(zona) !== chave(FORA_DOS_BAIRROS[BAIRRO_ZEU].zona)) return u;
    return Object.fromEntries(Object.entries(u).map(([k, v]) => [k, v.split(',').map(t => t.trim()).filter(t => t && !/\(\*\)$/.test(t)).join(', ') || '-']));
};
const indicesDaZona     = buscaPor(INDICES_DB);           // PDDUA_A82_INDICES_URBANISTICOS
const lotesDaZona       = buscaPor(LOTES_DB);             // PDDUA_A82_LOTES_MINIMOS
const recuosDaZona      = buscaPor(RECUOS_DB);            // PDDUA_A82_RECUOS_MINIMOS
// zona urbana (Anexo 6) e macrozona (Anexo 5.2) do bairro: { zona, macrozona } (ZEU e RURAL: acima, com a sigla para a tela)
const zonaDoBairro = nome => {
    const fora = nomeForaDosBairros(nome);
    if (fora) return { ...FORA_DOS_BAIRROS[fora], macrozona: '-' };
    const z = zonaUrbana(nome);
    return z ? { ...z, macrozona: (macrozonaDoBairro(nome) || {}).macrozona || '-' } : null;
};
// zoneamento ambiental do bairro: Anexo 7 (za) + Anexo 7.1 (traMin, alfa, beta) + taxa de permeabilidade mínima da ZA (leis/<cidade>/regras.js)
const ambientalDoBairro = nome => {
    const za = zonaAmbiental(nome), tra = traDoBairro(nome);
    if (!za && !tra) return null;
    const amb = { ...za, ...tra };
    amb.permMin = REGRAS.PERMEABILIDADE.minimoPorZA[amb.za] ?? null;
    return amb;
};

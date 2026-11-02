/* UP! Urban Planning — CONSULTAS às tabelas da lei, por bairro ou zona (ignorando acentos e maiúsculas)
   Usa as estruturas entregues pelos leitores da cidade (leis/<cidade>/tabelas.js). */
'use strict';

/* =========================================================
   CONSULTAS (por bairro ou zona, ignorando acentos e maiúsculas)
   ========================================================= */
const bairroCanonico    = s => BAIRROS.find(n => chave(n) === chave(s)) || null;
const regiaoDoBairro    = buscaPor(REGIAO_DB);            // BAIRROS (coluna REGIAO_URBANA)
const zonaUrbana        = buscaPor(ZONA_DB);              // PDDUA_A6_ZONAS_URBANAS
const macrozonaDoBairro = buscaPor(MACROZONA_DB);         // PDDUA_A52_MACROZONA_URBANA
const zonaAmbiental     = buscaPor(ZONAS_AMBIENTAIS_DB);  // PDDUA_A7_ZONAS_AMBIENTAIS
const traDoBairro       = buscaPor(TRA_DB);               // PDDUA_A71_TRA
const usosDaZona        = buscaPor(CATEGORIA_USO_DB);     // PDDUA_A81_CATEGORIA_USO
const indicesDaZona     = buscaPor(INDICES_DB);           // PDDUA_A82_INDICES_URBANISTICOS
const lotesDaZona       = buscaPor(LOTES_DB);             // PDDUA_A82_LOTES_MINIMOS
const recuosDaZona      = buscaPor(RECUOS_DB);            // PDDUA_A82_RECUOS_MINIMOS
// zona urbana (Anexo 6) e macrozona (Anexo 5.2) do bairro: { zona, macrozona }
const zonaDoBairro = nome => {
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

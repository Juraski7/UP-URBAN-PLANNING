/* UP! Urban Planning — VAGAS EXIGIDAS pela quantidade de UHs (REGRAS.VAGAS da cidade): a mesma conta na aba Projeto e no
   gerador de vagas e blocos do Estudo de Massas (que carrega este arquivo também).
   Moradores: UHs × vagas por UH, para cima. Visitantes: acima de N UHs, um percentual das de morador, sem a fração.
   PcD e idoso: percentual das vagas OFERECIDAS do grupo (ofer.moradores, ofer.visitantes; sem elas, das exigidas); PcD morador
   para cima, visitante PcD e idoso para baixo, no mínimo 1. Motos e bicicletas: acima de N vagas de automóvel exigidas, um
   percentual delas sem a fração, repartido entre motos e bicicletas (cada parte para baixo). */
'use strict';

function vagasExigidas(uhs, RV = REGRAS.VAGAS, ofer = {}) {
    const acima = v => Math.ceil(Math.round(v * 1e6) / 1e6), abaixo = v => Math.floor(v + 1e-9);
    const moradores = acima(uhs * RV.moradorPorUH);
    const moradoresPcd = acima((ofer.moradores || moradores) * RV.pcdMorador);
    const visitantes = uhs > RV.visitantesAcimaDeUHs ? abaixo(moradores * RV.visitantesPorVaga) : 0;
    const baseVis = ofer.visitantes || visitantes;
    const visitantesPcd = visitantes ? Math.max(1, abaixo(baseVis * RV.pcdVisitante)) : 0;
    const visitantesIdoso = visitantes ? Math.max(1, abaixo(baseVis * RV.idosoVisitante)) : 0;
    const auto = moradores + visitantes;
    const motosBikes = auto > RV.motosBikesAcimaDeVagas ? abaixo(auto * RV.motosBikesPorVaga) : 0;
    return { uhs, moradores, moradoresPcd, visitantes, visitantesPcd, visitantesIdoso, auto, pcd: moradoresPcd + visitantesPcd,
             idoso: visitantesIdoso, motosBikes, motos: abaixo(motosBikes * RV.motosProporcao), bikes: abaixo(motosBikes * (1 - RV.motosProporcao)) };
}

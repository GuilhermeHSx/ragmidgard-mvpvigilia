// Tempo de renascimento padrão, em minutos: [mínimo, máximo].
// "wiki"  = informado pela wiki do Midgard Eternal.
// "oficial" = padrão dos spawns pre-renewal do rAthena (o Midgard pode ter mudado; ajuste no programa).
// Chave: "idDoMonstro|mapa" ou "idDoMonstro" (vale para todos os mapas dele).
window.RESPAWN = {
  // ---- confirmados na wiki do Midgard ----
  '22404': { min: 120, max: 180, src: 'wiki' },              // Rei Anubis — 2 a 3 h
  '1708': { min: 0, max: 120, src: 'wiki' },                 // Memória de Thanatos — até 2 h
  '2022': { min: 0, max: 360, src: 'wiki' },                 // Sombra de Nidhogg — até 6 h

  // ---- padrão oficial (rAthena pre-re) ----
  '1873': { min: 720, max: 730, src: 'oficial' },            // Belzebu — 12 h (abbey03)
  '1059': { min: 120, max: 130, src: 'oficial' },            // Abelha-Rainha
  '1511': { min: 60, max: 70, src: 'oficial' },              // Amon Ra
  '1785|ra_fild02': { min: 240, max: 250, src: 'oficial' },  // Atroce
  '1785|ra_fild03': { min: 180, max: 190, src: 'oficial' },
  '1785|ra_fild04': { min: 300, max: 310, src: 'oficial' },
  '1785|ve_fild01': { min: 180, max: 190, src: 'oficial' },
  '1785|ve_fild02': { min: 360, max: 370, src: 'oficial' },
  '1039': { min: 120, max: 130, src: 'oficial' },            // Bafomé
  '1086': { min: 60, max: 70, src: 'oficial' },              // Besouro-Ladrão Dourado
  '1871': { min: 120, max: 130, src: 'oficial' },            // Bispo Decadente
  '1251': { min: 60, max: 70, src: 'oficial' },              // Cavaleiro Tempestuoso
  '1719': { min: 180, max: 190, src: 'oficial' },            // Detardeurus
  '1046|gef_dun02': { min: 120, max: 130, src: 'oficial' },  // Doppelganger
  '1046|gld_dun02': { min: 480, max: 490, src: 'oficial' },
  '1389': { min: 60, max: 70, src: 'oficial' },              // Drácula
  '1112': { min: 120, max: 130, src: 'oficial' },            // Drake
  '1115|pay_fild11': { min: 120, max: 130, src: 'oficial' }, // Eddga
  '1115|gld_dun01': { min: 480, max: 490, src: 'oficial' },
  '1658': { min: 120, max: 130, src: 'oficial' },            // Egnigem Cenia
  '1157': { min: 60, max: 70, src: 'oficial' },              // Faraó
  '1150': { min: 60, max: 70, src: 'oficial' },              // Flor do Luar
  '1159': { min: 120, max: 130, src: 'oficial' },            // Freeoni
  '1312': { min: 60, max: 70, src: 'oficial' },              // General Tartaruga
  '1885': { min: 60, max: 70, src: 'oficial' },              // Gorynych
  '1252': { min: 120, max: 130, src: 'oficial' },            // Hatii
  '1832': { min: 660, max: 670, src: 'oficial' },            // Ifrit
  '1734': { min: 120, max: 180, src: 'oficial' },            // Kiel D-01
  '1630': { min: 117, max: 127, src: 'oficial' },            // Lady Branca
  '1688': { min: 420, max: 430, src: 'oficial' },            // Lady Tanee
  '1147|anthell02': { min: 120, max: 130, src: 'oficial' },  // Maya
  '1147|gld_dun03': { min: 480, max: 490, src: 'oficial' },
  '1917': { min: 720, max: 730, src: 'oficial' },            // Morroc Ferido
  '1087|gef_fild02': { min: 1440, max: 1450, src: 'oficial' }, // Orc Herói
  '1087|gef_fild14': { min: 60, max: 70, src: 'oficial' },
  '1038': { min: 60, max: 70, src: 'oficial' },              // Osíris
  '1768': { min: 300, max: 310, src: 'oficial' },            // Pesar Noturno
  '1623': { min: 125, max: 135, src: 'oficial' },            // RSX-0806
  '1492': { min: 91, max: 101, src: 'oficial' },             // Samurai Encarnado
  '1272|gl_chyard': { min: 60, max: 70, src: 'oficial' },    // Senhor das Trevas
  '1272|gld_dun04': { min: 480, max: 490, src: 'oficial' },
  '1190': { min: 120, max: 130, src: 'oficial' },            // Senhor dos Orcs
  '1418': { min: 94, max: 104, src: 'oficial' },             // Serpente Suprema
  '1583': { min: 300, max: 310, src: 'oficial' },            // Tao Gunka
  '1751': { min: 480, max: 490, src: 'oficial' },            // Valquíria Randgris
  '1685': { min: 120, max: 130, src: 'oficial' },            // Vesper
};
// Minibosses sem dado: 60 a 70 min (estimativa). Ajuste quando souber o tempo certo.
window.RESPAWN_MINI_DEFAULT = { min: 60, max: 70, src: 'estimativa' };
window.RESPAWN_MVP_DEFAULT = { min: 120, max: 130, src: 'estimativa' };

/* Tradutor dos scripts de item do servidor (rAthena) para português.
   FX.lines(script) -> [{ t: 'texto', raw: 'código', cond: 'condição' | '' }]
   FX.short(script) -> resumo numa linha
   O que ele não sabe traduzir volta com t = null e aparece como código. */
(() => {
'use strict';
const STAT = { bStr: 'FOR', bAgi: 'AGI', bVit: 'VIT', bInt: 'INT', bDex: 'DES', bLuk: 'SOR', bAllStats: 'Todos os atributos' };
const RC = { RC_DemiHuman: 'Humanoides', RC_Player_Human: 'jogadores', RC_Brute: 'Brutos', RC_Demon: 'Demônios', RC_Undead: 'Mortos-Vivos', RC_Insect: 'Insetos',
  RC_Fish: 'Peixes', RC_Plant: 'Plantas', RC_Formless: 'Amorfos', RC_Angel: 'Anjos', RC_Dragon: 'Dragões', RC_All: 'todas as raças', RC_Player_Doram: 'Dorams', RC_Boss: 'chefes', RC_NonBoss: 'monstros comuns' };
const EL = { Ele_Neutral: 'Neutro', Ele_Water: 'Água', Ele_Earth: 'Terra', Ele_Fire: 'Fogo', Ele_Wind: 'Vento', Ele_Poison: 'Veneno',
  Ele_Holy: 'Sagrado', Ele_Dark: 'Sombrio', Ele_Ghost: 'Fantasma', Ele_Undead: 'Morto-Vivo', Ele_All: 'todos os elementos' };
const SZ = { Size_Small: 'Pequenos', Size_Medium: 'Médios', Size_Large: 'Grandes', Size_All: 'todos os tamanhos' };
const CL = { Class_Boss: 'chefes e MVPs', Class_Normal: 'monstros comuns', Class_All: 'todos os monstros' };
const EFF = { Eff_Stun: 'Atordoamento', Eff_Freeze: 'Congelamento', Eff_Stone: 'Petrificação', Eff_Sleep: 'Sono', Eff_Poison: 'Envenenamento',
  Eff_Curse: 'Maldição', Eff_Silence: 'Silêncio', Eff_Confusion: 'Confusão', Eff_Blind: 'Cegueira', Eff_Bleeding: 'Sangramento', Eff_DPoison: 'Veneno Mortal' };
const SC = { SC_ASPDPOTION0: 'Poção da Concentração', SC_ASPDPOTION1: 'Poção do Despertar', SC_ASPDPOTION2: 'Poção da Fúria Selvagem',
  SC_STRFOOD: 'FOR', SC_AGIFOOD: 'AGI', SC_VITFOOD: 'VIT', SC_INTFOOD: 'INT', SC_DEXFOOD: 'DES', SC_LUKFOOD: 'SOR',
  SC_POISON: 'Envenenamento', SC_SILENCE: 'Silêncio', SC_BLIND: 'Cegueira', SC_CONFUSION: 'Confusão', SC_CURSE: 'Maldição', SC_HALLUCINATION: 'Alucinação',
  SC_STONE: 'Petrificação', SC_FREEZE: 'Congelamento', SC_STUN: 'Atordoamento', SC_SLEEP: 'Sono', SC_BLEEDING: 'Sangramento', SC_DPOISON: 'Veneno Mortal',
  SC_INCREASEAGI: 'Aumentar Agilidade', SC_BLESSING: 'Bênção', SC_ITEMBOOST: 'bônus de drop', SC_EXPBOOST: 'bônus de EXP' };
const SK = { KN_BOWLINGBASH: 'Impacto de Tyr', WS_CARTTERMINATION: 'Terror do Carrinho', MC_MAMMONITE: 'Mammonita', SM_BASH: 'Golpe Fulminante', SM_MAGNUM: 'Impacto Explosivo',
  SM_PROVOKE: 'Provocar', SM_ENDURE: 'Vigor', KN_SPEARSTAB: 'Estocada', KN_PIERCE: 'Perfurar', KN_BRANDISHSPEAR: 'Brandir Lança', LK_JOINTBEAT: 'Golpe Articulado',
  MG_FIREBOLT: 'Lanças de Fogo', MG_COLDBOLT: 'Lanças de Gelo', MG_LIGHTNINGBOLT: 'Relâmpago', MG_SOULSTRIKE: 'Ataque Espiritual', MG_FIREBALL: 'Bola de Fogo',
  MG_FROSTDIVER: 'Rajada Congelante', MG_NAPALMBEAT: 'Ataque Espiritual (Napalm)', MG_THUNDERSTORM: 'Tempestade de Raios', MG_SIGHT: 'Chama Reveladora',
  MG_STONECURSE: 'Petrificar', MG_FIREWALL: 'Barreira de Fogo', MG_SAFETYWALL: 'Escudo Mágico', MG_ENERGYCOAT: 'Proteção Arcana',
  WZ_STORMGUST: 'Nevasca', WZ_METEOR: 'Chuva de Meteoros', WZ_QUAGMIRE: 'Pântano dos Mortos', WZ_FIREPILLAR: 'Coluna de Fogo', WZ_ESTIMATION: 'Sentido Sobrenatural',
  WZ_HEAVENDRIVE: 'Fúria da Terra', WZ_EARTHSPIKE: 'Coluna de Pedra', WZ_JUPITEL: 'Trovão de Júpiter', WZ_VERMILION: 'Ira de Thor', WZ_FROSTNOVA: 'Congelar',
  AL_HEAL: 'Curar', AL_DECAGI: 'Diminuir Agilidade', AL_INCAGI: 'Aumentar Agilidade', AL_BLESSING: 'Bênção', AL_CRUCIS: 'Signum Crucis', AL_TELEPORT: 'Teleporte',
  AL_HOLYLIGHT: 'Luz Divina', AL_ANGELUS: 'Angelus', AL_PNEUMA: 'Pneuma', AL_RUWACH: 'Ruwach', PR_KYRIE: 'Kyrie Eleison', PR_LEXAETERNA: 'Lex Aeterna',
  PR_IMPOSITIO: 'Impositio Manus', PR_MAGNIFICAT: 'Magnificat', PR_GLORIA: 'Gloria', PR_LEXDIVINA: 'Lex Divina', PR_TURNUNDEAD: 'Esconjurar',
  PR_SUFFRAGIUM: 'Suffragium', PR_ASPERSIO: 'Aspersio', PR_STRECOVERY: 'Recuperação', PR_SANCTUARY: 'Santuário', HP_ASSUMPTIO: 'Assumptio',
  ALL_RESURRECTION: 'Ressuscitar', TF_DOUBLE: 'Ataque Duplo', TF_DETOXIFY: 'Desintoxicar', TF_PICKSTONE: 'Pegar Pedra', TF_BACKSLIDING: 'Recuar',
  TF_HIDING: 'Esconderijo', TF_POISON: 'Envenenar', TF_STEAL: 'Furto', TF_THROWSTONE: 'Arremessar Pedra', RG_BACKSTAP: 'Apunhalar', RG_RAID: 'Ataque Surpresa',
  RG_INTIMIDATE: 'Intimidar', RG_STRIPWEAPON: 'Remover Arma', AS_SPLASHER: 'Explosão Tóxica', AS_KATAR: 'Perícia com Katar', AS_SONICBLOW: 'Lâminas Destruidoras',
  AS_CLOAKING: 'Furtividade', AS_GRIMTOOTH: 'Tocaia', ASC_METEORASSAULT: 'Impacto Meteoro', AM_ACIDTERROR: 'Terror Ácido', AM_DEMONSTRATION: 'Fogo Grego',
  AM_POTIONPITCHER: 'Arremessar Poção', AC_CHARGEARROW: 'Disparo Violento', AC_DOUBLE: 'Rajada de Flechas', AC_SHOWER: 'Chuva de Flechas', AC_CONCENTRATION: 'Concentração',
  HT_BLITZBEAT: 'Ataque Aéreo', HT_DETECTING: 'Alerta', MO_EXPLOSIONSPIRITS: 'Fúria', MO_EXTREMITYFIST: 'Asura Strike', MO_INVESTIGATE: 'Impacto Psíquico',
  CH_SOULCOLLECT: 'Zen', PA_PRESSURE: 'Gloria Domini', PA_SHIELDCHAIN: 'Escudo Bumerangue Rápido', CR_GRANDCROSS: 'Grand Cross', CR_SHIELDBOOMERANG: 'Escudo Bumerangue',
  CR_HOLYCROSS: 'Crux Divinum', CR_AUTOGUARD: 'Bloqueio', SA_LANDPROTECTOR: 'Magnetic Earth', SA_DRAGONOLOGY: 'Dragonologia', SA_DISPELL: 'Desencantar',
  SA_SPELLBREAKER: 'Quebra-Magia', SA_CASTCANCEL: 'Cancelar Magia', SA_FLAMELAUNCHER: 'Encantar com Chama', SA_FROSTWEAPON: 'Encantar com Gelo',
  SA_LIGHTNINGLOADER: 'Encantar com Vento', SA_SEISMICWEAPON: 'Encantar com Terra', SA_CLASSCHANGE: 'Transformação', ST_FULLSTRIP: 'Despir Total',
  CG_TAROTCARD: 'Cartas do Destino', MC_IDENTIFY: 'Identificar', MC_LOUD: 'Grito de Guerra', BS_GREED: 'Ganância', BS_WEAPONPERFECT: 'Perfeição de Arma',
  BS_OVERTHRUST: 'Força Violenta', BS_ADRENALINE: 'Adrenalina', TK_RUN: 'Corrida', TK_HIGHJUMP: 'Salto Alto', NV_FIRSTAID: 'Primeiros Socorros',
  NPC_EARTHQUAKE: 'Terremoto', NPC_PULSESTRIKE: 'Pulse Strike', NPC_MAGICMIRROR: 'Espelho Mágico', NPC_STONESKIN: 'Pele de Pedra', NPC_HELLPOWER: 'Poder do Inferno',
  NPC_VAMPIRE_GIFT: 'Dom Vampírico', NPC_WIDESOULDRAIN: 'Dreno de Alma', NPC_CRITICALWOUND: 'Ferida Crítica', NPC_WIDECURSE: 'Maldição em Área',
  NPC_ANTIMAGIC: 'Antimagia', NPC_POWERUP: 'Fortalecer', NPC_AGIUP: 'Acelerar', NPC_DARKBREATH: 'Hálito Sombrio', NPC_SUMMONSLAVE: 'Invocar Servos' };
const JOB = { Novice: 'Aprendiz', Swordman: 'Espadachim', Mage: 'Mago', Archer: 'Arqueiro', Acolyte: 'Noviço', Merchant: 'Mercador', Thief: 'Gatuno',
  Knight: 'Cavaleiro', Priest: 'Sacerdote', Wizard: 'Bruxo', Blacksmith: 'Ferreiro', Hunter: 'Caçador', Assassin: 'Mercenário', Crusader: 'Templário',
  Monk: 'Monge', Sage: 'Sábio', Rogue: 'Arruaceiro', Alchemist: 'Alquimista', Bard: 'Bardo', Dancer: 'Odalisca', Taekwon: 'Taekwon', Star_Gladiator: 'Mestre Taekwon',
  Soul_Linker: 'Espiritualista', Gunslinger: 'Justiceiro', Ninja: 'Ninja', SuperNovice: 'Super Aprendiz', Super_Novice: 'Super Aprendiz' };
const WV = { W_1HSWORD: 'espada de 1 mão', W_2HSWORD: 'espada de 2 mãos', W_DAGGER: 'adaga', W_1HSPEAR: 'lança de 1 mão', W_2HSPEAR: 'lança de 2 mãos',
  W_1HAXE: 'machado de 1 mão', W_2HAXE: 'machado de 2 mãos', W_MACE: 'maça', W_STAFF: 'cajado', W_BOW: 'arco', W_KNUCKLE: 'soqueira', W_MUSICAL: 'instrumento',
  W_WHIP: 'chicote', W_BOOK: 'livro', W_KATAR: 'katar', W_FIST: 'mãos vazias' };
const EQI = { EQI_GARMENT: 'da capa', EQI_ARMOR: 'da armadura', EQI_HAND_R: 'da arma', EQI_HAND_L: 'do escudo', EQI_SHOES: 'do sapato', EQI_HEAD_TOP: 'do chapéu' };
const human = v => String(v).replace(/getequiprefinerycnt\((\w+)\)/g, (_, e) => 'refino ' + (EQI[e] || ''))
  .replace(/getrefine\(\)/g, 'refino').replace(/JobLevel/g, 'nível de classe').replace(/BaseLevel/g, 'nível de base')
  .replace(/readparam\((b\w+)\)/g, (_, b) => STAT[b] || b).replace(/\.@\w+/g, 'refino').replace(/\*/g, '×').replace(/\s+/g, ' ');
const unwrap = v => { let x = String(v).trim(); while (/^\((.*)\)$/.test(x) && balanced(x.slice(1, -1))) x = x.slice(1, -1).trim(); return x; };
const balanced = x => { let d = 0; for (const c of x) { if (c === '(') d++; if (c === ')' && --d < 0) return false; } return d === 0; };
const isNum = v => /^-?\d+(\.\d+)?$/.test(String(v).trim());
const SKID = { 5: 'SM_BASH', 7: 'SM_MAGNUM', 13: 'MG_SOULSTRIKE', 14: 'MG_COLDBOLT', 15: 'MG_FROSTDIVER', 17: 'MG_FIREBALL', 19: 'MG_FIREBOLT',
  20: 'MG_LIGHTNINGBOLT', 21: 'MG_THUNDERSTORM', 28: 'AL_HEAL', 42: 'MC_MAMMONITE', 46: 'AC_DOUBLE', 47: 'AC_SHOWER', 56: 'KN_PIERCE',
  57: 'KN_BRANDISHSPEAR', 58: 'KN_SPEARSTAB', 59: 'KN_SPEARBOOMERANG', 62: 'KN_BOWLINGBASH', 83: 'WZ_METEOR', 84: 'WZ_JUPITEL', 85: 'WZ_VERMILION',
  89: 'WZ_STORMGUST', 136: 'AS_SONICBLOW', 271: 'MO_EXTREMITYFIST' };
Object.assign(SK, { KN_SPEARBOOMERANG: 'Lança Bumerangue' });
const skn = x => { const k = String(x).replace(/"/g, '').trim(); const a = SKID[k] || k; return SK[a] || a; };
const sign = v => isNum(v) ? (+v >= 0 ? '+' : '') + (+v) : '+(' + v + ')';
const p10 = v => isNum(v) ? fmt(+v / 10) + '%' : '(' + v + ')/10%';     // por mil
const p100 = v => isNum(v) ? fmt(+v / 100) + '%' : '(' + v + ')/100%';   // por dez mil
const fmt = n => String(Math.round(n * 100) / 100).replace('.', ',');
const ms = v => { const s = +v / 1000; return s >= 60 ? fmt(s / 60) + ' min' : fmt(s) + ' s'; };
const itemName = id => (window.ITEMS && window.ITEMS[id] && window.ITEMS[id].name) || '#' + id;
const mobName = id => (window.MOBNAME && window.MOBNAME(+id)) || 'monstro #' + id;

function bonus(n, k, a) {
  const p = a; // argumentos já separados
  switch (k) {
    case 'bMaxHP': return `HP máx. ${sign(p[0])}`;
    case 'bMaxSP': return `SP máx. ${sign(p[0])}`;
    case 'bMaxHPrate': case 'bMaxHPRate': return `HP máx. ${sign(p[0])}%`;
    case 'bMaxSPrate': case 'bMaxSPRate': return `SP máx. ${sign(p[0])}%`;
    case 'bBaseAtk': return `ATQ ${sign(p[0])}`;
    case 'bAtkRate': return `ATQ ${sign(p[0])}%`;
    case 'bMatkRate': return `ATQM ${sign(p[0])}%`;
    case 'bDef': return `DEF ${sign(p[0])}`;
    case 'bMdef': return `DEFM ${sign(p[0])}`;
    case 'bDefRate': return `DEF do equipamento ${sign(p[0])}%`;
    case 'bDef2Rate': return `DEF de VIT ${sign(p[0])}%`;
    case 'bHit': return `Precisão ${sign(p[0])}`;
    case 'bFlee': return `Esquiva ${sign(p[0])}`;
    case 'bFlee2': return `Esquiva perfeita ${sign(p[0])}`;
    case 'bCritical': return `Crítico ${sign(p[0])}`;
    case 'bAspdRate': return `Velocidade de ataque ${sign(p[0])}%`;
    case 'bAspd': return `ASPD ${sign(p[0])}`;
    case 'bSpeedRate': return `Velocidade de movimento +${p[0]}%`;
    case 'bCastrate': return `Tempo de conjuração ${sign(p[0])}%`;
    case 'bDelayRate': return `Pós-conjuração ${sign(p[0])}%`;
    case 'bUseSPrate': case 'buseSPRate': return `Consumo de SP ${sign(p[0])}%`;
    case 'bHealPower': return `Cura das tuas skills ${sign(p[0])}%`;
    case 'bHPrecovRate': return `Regeneração natural de HP ${sign(p[0])}%`;
    case 'bSPrecovRate': return `Regeneração natural de SP ${sign(p[0])}%`;
    case 'bAtkEle': return `Ataque com propriedade ${EL[p[0]] || p[0]}`;
    case 'bDefEle': return `Armadura vira propriedade ${EL[p[0]] || p[0]}`;
    case 'bSplashRange': { const s = 1 + 2 * +p[0]; return `Ataques físicos atingem em área (${s}×${s} ao redor do alvo)`; }
    case 'bNoSizeFix': return 'Sem penalidade de tamanho na arma';
    case 'bNoKnockback': return 'Não é empurrado por skills';
    case 'bNoWalkDelay': return 'Não trava ao levar dano';
    case 'bNoGemStone': return 'Skills não gastam gema';
    case 'bNoMagicDamage': return `Imune a ${p[0]}% do dano mágico (e das magias de suporte)`;
    case 'bRestartFullRecover': return 'Ressuscita com HP e SP cheios';
    case 'bIntravision': return 'Vê inimigos escondidos';
    case 'bUnbreakableWeapon': return 'A arma não quebra';
    case 'bUnbreakableArmor': return 'A armadura não quebra';
    case 'bUnbreakableGarment': return 'A capa não quebra';
    case 'bUnbreakableShield': return 'O escudo não quebra';
    case 'bUnbreakableHelm': return 'O chapéu não quebra';
    case 'bUnbreakableShoes': return 'O sapato não quebra';
    case 'bBreakArmorRate': return `${p100(p[0])} de chance de quebrar a armadura do alvo`;
    case 'bBreakWeaponRate': return `${p100(p[0])} de chance de quebrar a arma do alvo`;
    case 'bLongAtkDef': return `-${p[0]}% de dano físico de longe`;
    case 'bShortWeaponDamageReturn': return `Devolve ${p[0]}% do dano corpo a corpo recebido`;
    case 'bMagicDamageReturn': return `${p[0]}% de chance de refletir magias`;
    case 'bPerfectHitRate': return `${p[0]}% dos ataques acertam sempre`;
    case 'bClassChange': return `${p100(p[0])} de chance de transformar o monstro atacado`;
    case 'bHPGainValue': return `Recupera ${p[0]} de HP ao matar com ataque físico`;
    case 'bSPGainValue': return `Recupera ${p[0]} de SP ao matar com ataque físico`;
    case 'bSPDrainValue': return `Recupera ${p[0]} de SP a cada golpe`;
    case 'bHPDrainValue': return `Recupera ${p[0]} de HP a cada golpe`;
    case 'bDefRatioAtkClass': return `Quanto mais DEF o alvo tiver, mais dano em ${CL[p[0]] || p[0]}`;
    case 'bNoCastCancel': return 'A conjuração não é interrompida';
    case 'bCastRate': return `Tempo de conjuração ${sign(p[0])}%`;
    case 'bMAtkRate': return `ATQM ${sign(p[0])}%`;
    case 'bSPDrainValueRace': return `Recupera ${p[1]} de SP a cada golpe em ${RC[p[0]] || p[0]}`;
    case 'bAddMonsterDropItemGroup': return `${p100(p[1])} de chance de dropar um item extra de um grupo`;
    case 'bIgnoreDefRaceRate': return `Ignora ${p[1]}% da DEF de ${RC[p[0]] || p[0]}`;
    case 'bIgnoreDefClassRate': return `Ignora ${p[1]}% da DEF de ${CL[p[0]] || p[0]}`;
    case 'bIgnoreMdefRate': return `Ignora ${p[0]}% da DEFM`;
    case 'bCritAtkRate': return `Dano crítico ${sign(p[0])}%`;
    case 'bLongAtkRate': return `Dano físico à distância ${sign(p[0])}%`;
    case 'bComaRace': return `${p100(p[1])} de chance de deixar ${RC[p[0]] || p[0]} com 1 de HP`;
    case 'bComaClass': return `${p100(p[1])} de chance de deixar ${CL[p[0]] || p[0]} com 1 de HP`;
    case 'bAddDefMonster': return `-${p[1]}% de dano recebido de ${mobName(p[0])}`;
    case 'bAddMdefMonster': return `-${p[1]}% de dano mágico recebido de ${mobName(p[0])}`;
    case 'bAutoSpellOnSkill': return `${p10(p[3])} de chance de soltar ${skn(p[1])} nv ${p[2]} ao usar ${skn(p[0])}`;
    case 'bSubDefEle': return `-${p[1]}% de dano recebido por quem tem armadura ${EL[p[0]] || p[0]}`;
    case 'bMagicAddEle': return `${sign(p[1])}% de dano mágico em monstros ${EL[p[0]] || p[0]}`;
    case 'bMagicAddSize': return `${sign(p[1])}% de dano mágico em ${SZ[p[0]] || p[0]}`;
    case 'bMagicAddClass': return `${sign(p[1])}% de dano mágico em ${CL[p[0]] || p[0]}`;
    case 'bAddRace2': case 'bSubRace2': return `${sign(p[1])}% de dano contra um grupo especial de monstros`;
    case 'bWeaponAtkRate': return `ATQ da arma ${sign(p[0])}%`;
    case 'bMatk': return `ATQM ${sign(p[0])}`;
    case 'bVariableCastrate': return `Conjuração variável ${sign(p[0])}%`;
    case 'bFixedCastrate': return `Conjuração fixa ${sign(p[0])}%`;
    case 'bMaxHPrecovRate': return `Regeneração de HP ${sign(p[0])}%`;
    case 'bAddMonsterDropChainItem': return 'Chance de dropar itens extras dos monstros';
    case 'bGetZenyNum': return `Ganha até ${p[0]} zeny ao matar`;
    case 'bSkillHeal': return `${skn(p[0])} cura ${sign(p[1])}%`;
    case 'bSkillCooldown': return `Recarga de ${skn(p[0])} ${sign(+p[1] / 1000)} s`;
    case 'bSkillUseSP': return `${skn(p[0])} gasta ${sign(-p[1])} de SP`;
    case 'bSkillUseSPrate': return `${skn(p[0])} gasta ${sign(-p[1])}% de SP`;
    case 'bCastrateSkill': case 'bCastrate2': return `Conjuração de ${skn(p[0])} ${sign(p[1])}%`;
    case 'bAddItemGroupHealRate': return `Poções curam ${sign(p[1])}%`;
    case 'bExpAddClass': return `${sign(p[1])}% de EXP em ${CL[p[0]] || p[0]}`;
    case 'bHealPower2': return `Cura recebida ${sign(p[0])}%`;
    case 'bAddHealRate': return `Cura recebida ${sign(p[0])}%`;
    case 'bAddEffWhenHit2': return `${p100(p[1])} de chance de sofrer ${EFF[p[0]] || p[0]} ao ser atingido`;
    case 'bResEffect': return `${p100(p[1])} de resistência a ${EFF[p[0]] || p[0]}`;
    case 'bIgnoreDefRace': return `Ignora a DEF de ${RC[p[0]] || p[0]}`;
    case 'bIgnoreDefClass': return `Ignora a DEF de ${CL[p[0]] || p[0]}`;
    case 'bAddRace': return `${sign(p[1])}% de dano físico em ${RC[p[0]] || p[0]}`;
    case 'bSubRace': return `${-p[1] <= 0 ? '-' : '+'}${Math.abs(p[1])}% de dano recebido de ${RC[p[0]] || p[0]}`;
    case 'bMagicAddRace': return `${sign(p[1])}% de dano mágico em ${RC[p[0]] || p[0]}`;
    case 'bAddEle': return `${sign(p[1])}% de dano em monstros ${EL[p[0]] || p[0]}`;
    case 'bSubEle': return `-${p[1]}% de dano ${EL[p[0]] ? 'de propriedade ' + EL[p[0]] : p[0]} recebido`;
    case 'bAddSize': return `${sign(p[1])}% de dano em ${SZ[p[0]] || p[0]}`;
    case 'bSubSize': return `-${p[1]}% de dano recebido de ${SZ[p[0]] || p[0]}`;
    case 'bAddClass': return `${sign(p[1])}% de dano em ${CL[p[0]] || p[0]}`;
    case 'bSubClass': return `-${p[1]}% de dano recebido de ${CL[p[0]] || p[0]}`;
    case 'bAddDamageClass': return `${sign(p[1])}% de dano em ${mobName(p[0])}`;
    case 'bCriticalAddRace': return `Crítico ${sign(p[1])} contra ${RC[p[0]] || p[0]}`;
    case 'bIgnoreMdefClassRate': return `Ignora ${p[1]}% da DEFM de ${CL[p[0]] || p[0]}`;
    case 'bIgnoreMdefRaceRate': return `Ignora ${p[1]}% da DEFM de ${RC[p[0]] || p[0]}`;
    case 'bResEff': return `${p100(p[1])} de resistência a ${EFF[p[0]] || p[0]}`;
    case 'bAddEff': return `${p100(p[1])} de chance de causar ${EFF[p[0]] || p[0]} no alvo`;
    case 'bAddEff2': return `${p100(p[1])} de chance de causar ${EFF[p[0]] || p[0]} em você mesmo ao atacar`;
    case 'bAddEffWhenHit': return `${p100(p[1])} de chance de causar ${EFF[p[0]] || p[0]} em quem te bate`;
    case 'bAddEffOnSkill': return `${p100(p[2])} de chance de causar ${EFF[p[1]] || p[1]} ao usar ${skn(p[0])}`;
    case 'bSkillAtk': return `${sign(p[1])}% de dano em ${skn(p[0])}`;
    case 'bAddSkillBlow': return `${skn(p[0])} empurra o alvo ${p[1]} células`;
    case 'bHPDrainRate': return `${p10(p[0])} de chance de recuperar ${p[1]}% do dano causado como HP`;
    case 'bSPDrainRate': return `${p10(p[0])} de chance de recuperar ${p[1]}% do dano causado como SP`;
    case 'bHPLossRate': return `Perde ${p[0]} de HP a cada ${ms(p[1])}`;
    case 'bSPLossRate': return `Perde ${p[0]} de SP a cada ${ms(p[1])}`;
    case 'bHPRegenRate': return `Recupera ${p[0]} de HP a cada ${ms(p[1])}`;
    case 'bSPRegenRate': return `Recupera ${p[0]} de SP a cada ${ms(p[1])}`;
    case 'bSPVanishRate': return `${p10(p[0])} de chance de destruir ${p[1]}% do SP do alvo`;
    case 'bSPGainRace': return `Recupera ${p[1]} de SP ao matar ${RC[p[0]] || p[0]}`;
    case 'bAddItemHealRate': return `Poção ${itemName(p[0])} cura ${sign(p[1])}%`;
    case 'bExpAddRace': return `${sign(p[1])}% de EXP em ${RC[p[0]] || p[0]}`;
    case 'bDropAddRace': return `${sign(p[1])}% de drop em ${RC[p[0]] || p[0]}`;
    case 'bAddMonsterDropItem': return n === 3
      ? `${p100(p[2])} de chance de ${itemName(p[0])} cair de ${RC[p[1]] || p[1]}`
      : `${p100(p[1])} de chance de ${itemName(p[0])} cair dos monstros que você mata`;
    case 'bAutoSpell': return `${p10(p[2])} de chance de soltar ${skn(p[0])} nv ${p[1]} ao atacar`;
    case 'bAutoSpellWhenHit': return `${p10(p[2])} de chance de soltar ${skn(p[0])} nv ${p[1]} quando te batem`;
  }
  if (STAT[k]) return `${STAT[k]} ${sign(p[0])}`;
  return null;
}

function cond(c) {
  c = c.replace(/\s+/g, ' ').trim();
  let m;
  if ((m = c.match(/^getrefine\(\)\s*>=\s*(\d+)$/))) return `Com refino +${m[1]} ou mais`;
  if ((m = c.match(/^getrefine\(\)\s*>\s*(\d+)$/))) return `Com refino acima de +${m[1]}`;
  if ((m = c.match(/^readparam\((b\w+)\)\s*>=\s*(\d+)$/))) return `Com ${STAT[m[1]] || m[1]} base ${m[2]} ou mais`;
  if ((m = c.match(/^JobLevel\s*>=\s*(\d+)$/))) return `Com nível de classe ${m[1]} ou mais`;
  if ((m = c.match(/^BaseLevel\s*>=\s*(\d+)$/))) return `Com nível de base ${m[1]} ou mais`;
  if ((m = c.match(/^getrefine\(\)\s*<\s*(\d+)$/))) return `Com refino abaixo de +${m[1]}`;
  if (/isequipped|getequipid/.test(c)) return 'Usando junto com outro equipamento';
  if ((m = c.match(/^getskilllv\("?(\w+)"?\)\s*(==|>=)\s*(\d+)$/))) return `Se tiver ${skn(m[1])} nv ${m[3]}`;
  if (/\b(BaseClass|BaseJob|Class)\s*==/.test(c)) {
    const js = [...c.matchAll(/Job_(\w+)/g)].map(x => JOB[x[1]] || x[1]);
    const nm = js.length > 1 ? js.slice(0, -1).join(', ') + ' ou ' + js[js.length - 1] : js[0];
    return /BaseClass/.test(c) ? `Se a classe base for ${nm}` : `Se for ${nm}`;
  }
  if (/ITEMINFO_VIEW/.test(c)) {
    const ws = [...c.matchAll(/W_\w+/g)].map(x => WV[x[0]] || x[0]);
    return 'Se estiver com ' + (ws.length > 1 ? ws.slice(0, -1).join(', ') + ' ou ' + ws[ws.length - 1] : ws[0]);
  }
  return 'Se ' + c;
}

function splitArgs(a) {
  const out = []; let d = 0, cur = '';
  for (const c of a) { if (c === '(') d++; if (c === ')') d--; if (c === ',' && !d) { out.push(cur); cur = ''; } else cur += c; }
  out.push(cur); return out;
}
function stmt(s) {
  s = s.trim().replace(/;$/, '').trim();
  if (!s) return null;
  let m;
  if ((m = s.match(/^bonus(\d?)\s+(\w+)\s*(?:,(.*))?$/))) {
    const args = splitArgs(m[3] || '').map(x => x.trim().replace(/^"|"$/g, '')).map(x => isNum(x) || /^[A-Za-z_]+$/.test(x) ? x : unwrap(human(x)));
    return bonus(+(m[1] || 1), m[2], args);
  }
  if ((m = s.match(/^itemheal\s+(.+?)\s*,\s*(.+)$/))) {
    const r = v => { const x = v.match(/rand\((\d+),\s*(\d+)\)/); return x ? `${x[1]}~${x[2]}` : v; };
    const hp = r(m[1]), sp = r(m[2]);
    return ['Recupera', hp !== '0' ? `${hp} de HP` : '', hp !== '0' && sp !== '0' ? 'e' : '', sp !== '0' ? `${sp} de SP` : ''].filter(Boolean).join(' ');
  }
  if ((m = s.match(/^percentheal\s+(-?\d+)\s*,\s*(-?\d+)$/))) {
    return ['Recupera', +m[1] ? `${m[1]}% do HP` : '', +m[1] && +m[2] ? 'e' : '', +m[2] ? `${m[2]}% do SP` : ''].filter(Boolean).join(' ');
  }
  if ((m = s.match(/^heal\s+(-?\d+)\s*,\s*(-?\d+)$/))) return `Recupera ${m[1]} de HP e ${m[2]} de SP`;
  if ((m = s.match(/^sc_start\d?\s+(\w+)\s*,\s*(\d+)\s*,\s*(-?\d+)/))) {
    const n = SC[m[1]] || m[1].replace(/^SC_/, '');
    if (/FOOD$/.test(m[1])) return `${n} +${m[3]} por ${ms(m[2])}`;
    if (m[1] === 'SC_ITEMBOOST') return `+${m[3]}% de drop por ${ms(m[2])}`;
    if (m[1] === 'SC_EXPBOOST') return `+${m[3]}% de EXP por ${ms(m[2])}`;
    return `Efeito ${n} por ${ms(m[2])}`;
  }
  if ((m = s.match(/^sc_end\s+(\w+)$/))) return `Cura ${SC[m[1]] || m[1].replace(/^SC_/, '')}`;
  if ((m = s.match(/^skill\s+"?(\w+)"?\s*,\s*(\d+)/))) return `Libera a skill ${skn(m[1])} nv ${m[2]}`;
  if ((m = s.match(/^itemskill\s+"?(\w+)"?\s*,\s*(\d+)/))) return `Usa ${skn(m[1])} nv ${m[2]}`;
  if ((m = s.match(/^autobonus\d?\s+"\{(.*?)\}"\s*,\s*([^,]+?)\s*,\s*(\d+)/))) {
    const inner = lines(m[1]).map(x => x.t || x.raw).join(', ');
    return `${p10(m[2])} de chance, ao atacar, de ganhar por ${ms(m[3])}: ${inner}`;
  }
  if (/^pet\b/.test(s)) return 'Usado pra capturar um pet';
  if ((m = s.match(/^rentitem\s+(\d+)\s*,\s*(\d+)/))) return `Aluga ${itemName(m[1])} por ${ms(+m[2] * 1000)}`;
  if (/^getitem\s+rand/.test(s)) return 'Ao usar, dá itens aleatórios';
  if (/^searchstores\b/.test(s)) return 'Abre a busca de lojas';
  if (/^(skilleffect|dispbottom|message|mes|close|next)\b/.test(s)) return '';
  if ((m = s.match(/^sc_start\d?\s+SC_ENCHANTARMS\s*,\s*(\d+)\s*,\s*(\w+)/))) return `Encanta a arma com ${{ 1: 'Água', 2: 'Terra', 3: 'Fogo', 4: 'Vento', 5: 'Veneno', 6: 'Sagrado', 7: 'Sombrio', 8: 'Fantasma' }[m[2]] || m[2]} por ${ms(m[1])}`;
  if ((m = s.match(/^getitem\s*\(?\s*(\d+)\s*,\s*(\d+)/))) return `Ao usar, dá ${m[2]}× ${itemName(m[1])}`;
  if ((m = s.match(/^unitskilluseid\s+getcharid\(3\)\s*,\s*"?(\w+)"?\s*,\s*(\d+)/))) return `Ao usar, solta ${skn(m[1])} nv ${m[2]}`;
  if ((m = s.match(/^callfunc\s+"F_ManualExp"/))) return 'Bônus de EXP (manual)';
  if (/^callfunc\b/.test(s)) return 'Efeito especial do servidor (ver script)';
  if (/^(specialeffect2?|showscript|emotion|soundeffect|effect)\b/.test(s)) return '';
  if (/^(warp|openstorage|openguildstorage)\b/.test(s)) return /warp/.test(s) ? 'Teleporta' : 'Abre o armazém';
  if (/^(getexp|getexp2)\b/.test(s)) return 'Dá EXP ao usar';
  if (/^(getrandgroupitem|getgroupitem)\b/.test(s)) return 'Ao abrir, dá um item aleatório';
  if (/^\.@\w+\s*=/.test(s)) return '';
  if ((m = s.match(/^get(?:rand)?groupitem\s*\(?\s*(\w+)/))) return 'Ao abrir, dá um item aleatório' + ({ IG_BLUEBOX: ' (Caixa Azul)', IG_VIOLETBOX: ' (Caixa Roxa)', IG_CARDALBUM: ' (Álbum de Cartas)', IG_GIFTBOX: ' (Caixa de Presente)' }[m[1]] || '');
  if (/^guildgetexp\b/.test(s)) { const x = s.match(/rand\((\d+),\s*(\d+)\)/); return 'Dá EXP pro clã' + (x ? ` (${(+x[1]).toLocaleString('pt-BR')} a ${(+x[2]).toLocaleString('pt-BR')})` : ''); }
  if (/^homevolution\b/.test(s)) return 'Evolui o homúnculo';
  if (/^monster\b/.test(s)) return 'Invoca um monstro';
  if (/^cooking\b/.test(s)) return 'Abre a tela de culinária';
  if (/^(specialeffect|setfont|end)\b/.test(s)) return '';
  return null;
}

// percorre o script respeitando if { } else { }
function lines(script) {
  const src = (Array.isArray(script) ? script.join('\n') : String(script || '')).replace(/\r/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  const out = [];
  const stack = [];
  let i = 0, buf = '', pendingElse = null, guard = 0;
  const stmtEnd = from => { let q = false; for (let k = from; k < src.length; k++) { if (src[k] === '"') q = !q; else if (src[k] === ';' && !q) return k; } return src.length - 1; };
  const flush = () => {
    const raw = buf.trim(); buf = '';
    if (!raw) return;
    const t = stmt(raw);
    if (t === '') return;
    out.push({ t, raw: raw.replace(/;$/, '') + ';', cond: stack.filter(Boolean).join(' · ') });
  };
  while (i < src.length && guard++ < src.length * 4 + 50) {
    const rest = src.slice(i);
    let m;
    if (!buf.trim() && /^\s*if\s*\(/.test(rest)) {
      const open = i + rest.indexOf('(');
      let d = 0, j = open;
      for (; j < src.length; j++) { if (src[j] === '(') d++; else if (src[j] === ')' && --d === 0) break; }
      const after = src.slice(j + 1).match(/^\s*(\{)?/);
      m = [src.slice(i, j + 1) + after[0], src.slice(open + 1, j), after[1]];
    }
    if (m && m[1] !== undefined && /^\s*if/.test(m[0])) {
      const c = cond(m[1]);
      if (m[2]) { stack.push(c); pendingElse = c; i += m[0].length; continue; }
      // if sem chaves: vale só pro próximo comando
      const end = stmtEnd(i + m[0].length);
      stack.push(c); buf = src.slice(i + m[0].length, end + 1); flush(); stack.pop();
      pendingElse = c; i = end + 1; continue;
    }
    if (!buf.trim() && (m = rest.match(/^\s*else\s+(?=if\b)/))) { i += m[0].length; continue; }
    if (!buf.trim() && (m = rest.match(/^\s*else\s*(\{)?/))) {
      const c = 'Senão' + (pendingElse ? ` (sem: ${pendingElse.toLowerCase()})` : '');
      if (m[1]) { stack.push(c); i += m[0].length; continue; }
      const end = stmtEnd(i + m[0].length);
      stack.push(c); buf = src.slice(i + m[0].length, end + 1); flush(); stack.pop(); i = end + 1; continue;
    }
    const ch = src[i];
    if (ch === '"') { let j = src.indexOf('"', i + 1); if (j < 0) j = src.length - 1; buf += src.slice(i, j + 1); i = j + 1; continue; }
    if (ch === '}') { flush(); stack.pop(); i++; continue; }
    if (ch === '{') { i++; continue; }
    buf += ch; i++;
    if (ch === ';') flush();
  }
  flush();
  return out;
}

function short(script) {
  return lines(script).filter(x => x.t).slice(0, 4).map(x => (x.cond ? x.cond + ': ' : '') + x.t).join(' · ');
}

window.FX = { lines, short, skn, skills: SK };
})();

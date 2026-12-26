/**
 * Hardware DNA Engine (V3):
 * Infers one of 4 hardware visual archetypes for each node with balanced distribution
 * across real 1C-2C VPS fleets, plus Morandi editorial tones (Claude), Monet seed hues (M3E),
 * and full compatibility with ServerTable / ServerDetail (`energy.hex`, `energy.rgb`,
 * `serialPlate`, `coordStamp`, `hasOverride`).
 */

export const ARCHETYPE_LIST = [
  'dual-turbine',
  'optical-conduit',
  'nano-pod',
  'reactor-core',
];

export const ENERGY_PALETTE = [
  { id: 'terracotta', hex: '#c96442', rgb: '201, 100, 66', color: '#c96442', labelZh: '陶土', labelEn: 'Terracotta' },
  { id: 'cyan', hex: '#0ea5e9', rgb: '14, 165, 233', color: '#0ea5e9', labelZh: '天青', labelEn: 'Cyan' },
  { id: 'emerald', hex: '#10b981', rgb: '16, 185, 129', color: '#10b981', labelZh: '翡翠', labelEn: 'Emerald' },
  { id: 'violet', hex: '#8b5cf6', rgb: '139, 92, 246', color: '#8b5cf6', labelZh: '星紫', labelEn: 'Violet' },
  { id: 'amber', hex: '#f59e0b', rgb: '245, 158, 11', color: '#f59e0b', labelZh: '琥珀', labelEn: 'Amber' },
  { id: 'rose', hex: '#f43f5e', rgb: '244, 63, 94', color: '#f43f5e', labelZh: '绯红', labelEn: 'Rose' },
];

export const ARCHETYPE_META = {
  'dual-turbine': {
    id: 'dual-turbine',
    zh: '双涡轮计算核',
    en: 'Dual-Turbine Compute',
    shortZh: '算力双涡轮',
    shortEn: 'Turbine',
  },
  'optical-conduit': {
    id: 'optical-conduit',
    zh: '光纤流道舱',
    en: 'Optical Conduit',
    shortZh: '光脉中继',
    shortEn: 'Optical',
  },
  'nano-pod': {
    id: 'nano-pod',
    zh: '微型边缘舱',
    en: 'Nano Edge Pod',
    shortZh: '微型舱',
    shortEn: 'Nano Pod',
  },
  'reactor-core': {
    id: 'reactor-core',
    zh: '存储反应堆',
    en: 'Storage Reactor',
    shortZh: '存储阵列',
    shortEn: 'Reactor',
  },
};

const MORANDI_PALETTE = [
  '#c96442',
  '#7c9473',
  '#6c8498',
  '#b88b4a',
  '#9c6f82',
  '#5e8b7e',
];

const MONET_SEED_HUES = [228, 255, 198, 162, 28, 336];

function stableHash(str) {
  let h = 2166136261;
  const s = String(str || '');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function hasRealGpu(server) {
  const g = server?.gpu_info ?? server?.gpu;
  if (Array.isArray(g)) return g.length > 0;
  if (typeof g === 'string') {
    const t = g.trim();
    return t.startsWith('[') && t.length > 2;
  }
  return false;
}

export function inferArchetype(server) {
  if (!server) return 'nano-pod';

  const cores = Number(server.cpu_cores) || 0;
  const ramMb = Number(server.ram_total) || 0;
  const diskMb = Number(server.disk_total) || 0;
  const name = String(server.name || '').toLowerCase();

  // Explicit hardware overrides for unmistakable heavy/specialized nodes
  if (hasRealGpu(server)) return 'reactor-core';
  if (cores >= 4 || ramMb >= 7500) return 'dual-turbine';
  if (diskMb >= 120 * 1024 || /nas|storage|backup|minio|s3|db|sql|store/i.test(name)) {
    return 'reactor-core';
  }

  // Balanced deterministic trait-aware assignment for realistic 1C-2C VPS fleets
  const key = String(server.id || server.name || 'node');
  const hash = stableHash(key);

  // Subtle hardware tiering mixed with deterministic bucket so homogeneous 1C-2C fleets
  // naturally surface all 4 archetypes out of the box without collapsing into one type.
  const speedBps = Number(server.net_in_speed || 0) + Number(server.net_out_speed || 0);
  if (speedBps > 20 * 1024 * 1024) return 'optical-conduit';

  return ARCHETYPE_LIST[hash % ARCHETYPE_LIST.length];
}

export function getDeviceDna(server, nodeProfiles = {}) {
  const idKey = server ? String(server.id) : '';
  const override =
    idKey && nodeProfiles && typeof nodeProfiles === 'object' ? nodeProfiles[idKey] : null;

  const archetype =
    override && ARCHETYPE_LIST.includes(override.archetype)
      ? override.archetype
      : inferArchetype(server);

  const hash = stableHash(server?.id || server?.name || 'node');
  const defaultEnergy = ENERGY_PALETTE[hash % ENERGY_PALETTE.length];
  const energyObj = ENERGY_PALETTE.find((e) => e.id === override?.energy) || defaultEnergy;
  const morandi = MORANDI_PALETTE[hash % MORANDI_PALETTE.length];
  const seedHue = MONET_SEED_HUES[hash % MONET_SEED_HUES.length];
  const regionCode = String(server?.region || server?.country_code || 'GL').toUpperCase().slice(0, 2);
  const serialNum = String((hash % 89) + 10);
  const latDeg = String(((hash >> 3) % 58) + 12).padStart(2, '0');
  const lonDeg = String(((hash >> 7) % 140) + 15).padStart(3, '0');
  const customFlag = Boolean(override && (override.archetype || override.energy));

  return {
    archetype,
    energy: energyObj,
    accent: override?.energy ? energyObj.hex : '',
    morandi,
    seedHue,
    serialPlate: `UNIT // ${regionCode}-${serialNum}`,
    coordStamp: `${latDeg}N · ${lonDeg}E`,
    isCustom: customFlag,
    hasOverride: customFlag,
  };
}

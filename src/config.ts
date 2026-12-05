/**
 * Demo configuration for the interactive Christmas tree.
 * Edit text, photo count, colors and animation parameters here.
 */
export const CONFIG = {
  // ---------- 文案 ----------
  text: {
    to: 'Friend',                         // Recipient shown in the UI
    from: 'Open Source Demo',            // Signature shown in the UI
    title: 'Merry Christmas',
    subtitle: 'A little tree made of light.',
    // Lines shown in the letter popup
    surprise: [
      'A small tree, built from light,',
      'for a quiet winter moment.',
      'Merry Christmas!',
    ],
    surpriseTitle: 'A Christmas Note',
  },

  // ---------- 照片 ----------
  // public/photos/ 下的文件：top.jpg 是树顶大图，1.jpg、2.jpg……是树身照片
  photos: {
    top: `${import.meta.env.BASE_URL}photos/top.jpg`,
    count: 12, // 树身照片数量（增加照片时记得同步修改这里）
  },

  // ---------- 数量（电脑卡就调小） ----------
  counts: {
    foliage: 18000, // 树叶粒子
    lights: 200,   // 彩灯
    snow: 900,     // 雪花
  },

  // ---------- 树的尺寸 ----------
  tree: {
    height: 12,
    radius: 4.6,
  },

  // ---------- 开场动画（星尘聚合成树） ----------
  intro: {
    enabled: true,          // 改成 false 就恢复「打开直接出现」
    duration: 3.2,          // 总时长（秒），约 3 秒，带仪式感
    drift: 0.45,            // 先四散漂浮多久，再开始汇聚
    fadeStart: 2.55,        // 照片 / 星星在即将聚合完成时才开始淡入
    fadeEnd: 3.15,          // 完全显现的时刻
    swirl: 1.0,             // 多圈螺旋的速度倍数：1 = 每颗粒子严格转 2 圈或 4 圈
    entryMargin: 0.35,      // 起点超出屏幕边缘的距离（按屏幕比例）
    entrySpread: 0.8,       // 起点再向屏幕外延伸的范围
    entryDepth: 32,        // 起点所在的相机空间深度
    entrySway: 0.55,       // 飞行途中的漂浮幅度

    // Legacy nebula parameters retained for compatibility; the current intro does not use them.
    nebulaRadiusMin: 2.2,      // 内芯半径，越小中心越能聚拢
    nebulaRadiusMax: 20,       // 外缘半径，放大范围；外缘只有零星稀疏粒子
    nebulaDensity: 1.9,        // 中心密集程度：1 = 内外均匀，越大越往中心挤
    nebulaIrregularity: 0.34,  // 发散 / 不规则程度：0 = 正球形，越大越絮状
  },

  // ---------- 左手张手「散开」时的星尘 ----------
  // 和开场星云是两套独立参数：同样不规则、发散，但范围收敛一些，免得树散太远
  scatter: {
    radiusMin: 4.5,        // 内缘半径
    radiusMax: 17,         // 外缘半径（旧的规整球壳是 6.5~12）
    density: 1.05,         // 接近均匀，避免中心糊成一团亮核把树形盖住
    irregularity: 0.48,    // 发散 / 不规则程度，比开场更「炸开」
  },

  // ---------- 配色 ----------
  colors: {
    deepGreen: '#ffb7c5',
    midGreen: '#ff8fab',
    lightGreen: '#ffd1dc',
    gold: '#ffd67e',
    star: '#fff2b2',
    pink: '#ff8fb1',
    background: '#050a16',
  },
} as const

/** Captions under the instant-photo frames */
export const PHOTO_CAPTIONS = [
  'PHOTO 01', 'PHOTO 02', 'PHOTO 03', 'PHOTO 04',
  'PHOTO 05', 'PHOTO 06', 'PHOTO 07', 'PHOTO 08',
  'PHOTO 09', 'PHOTO 10', 'PHOTO 11', 'PHOTO 12',
]

import type { FurnitureItem, FurnitureKind, FurnitureSpec } from './types'

// Dimensions describe the footprint in local coordinates. A piece faces south at 0°.
export const catalog = {
  bedDouble: { name: 'Двуспальная кровать', width: 1740, depth: 2160, height: 1090 },
  bedSingle: { name: 'Детская кровать', width: 990, depth: 2120, height: 920 },
  nightstand: { name: 'Прикроватная тумба', width: 420, depth: 380, height: 470 },
  wardrobe: { name: 'Шкаф', width: 1660, depth: 570, height: 2600 },
  dresser: { name: 'Комод', width: 1050, depth: 370, height: 730 },
  desk: { name: 'Письменный стол', width: 1260, depth: 560, height: 745 },
  chair: { name: 'Рабочее кресло', width: 530, depth: 540, height: 850 },
  sofa: { name: 'Диван', width: 2550, depth: 930, height: 820 },
  ottoman: { name: 'Оттоманка', width: 760, depth: 640, height: 440 },
  coffeeTable: { name: 'Журнальный стол', width: 800, depth: 540, height: 340 },
  diningTable: { name: 'Обеденный стол', width: 1640, depth: 810, height: 750 },
  diningChair: { name: 'Стул', width: 450, depth: 480, height: 795 },
  tvConsole: { name: 'Тумба с телевизором', width: 2190, depth: 360, height: 1570 },
  kitchen: { name: 'Кухонный гарнитур', width: 4120, depth: 620, height: 2500 },
  island: { name: 'Остров', width: 1560, depth: 690, height: 920 },
  stool: { name: 'Барный стул', width: 390, depth: 415, height: 850 },
  vanity: { name: 'Тумба с раковиной', width: 650, depth: 430, height: 1870 },
  toilet: { name: 'Подвесной унитаз', width: 390, depth: 660, height: 1050 },
  shower: { name: 'Душевая', width: 830, depth: 830, height: 2110 },
  bath: { name: 'Ванна', width: 1660, depth: 725, height: 610 },
  laundry: { name: 'Стиральная и сушильная машины', width: 660, depth: 675, height: 2500 },
  entry: { name: 'Банкетка с зеркалом', width: 895, depth: 340, height: 2090 },
  armchair: { name: 'Кресло', width: 705, depth: 720, height: 800 },
  lounge: { name: 'Кожаное кресло', width: 820, depth: 985, height: 1020 },
  loveseat: { name: 'Двухместный диван', width: 1810, depth: 820, height: 710 },
  sideTable: { name: 'Кофейный столик', width: 465, depth: 465, height: 460 },
  plant: { name: 'Растение', width: 425, depth: 425, height: 1460, decor: true },
  ficus: { name: 'Терракотовое кашпо', width: 610, depth: 570, height: 735, decor: true },
  rug: { name: 'Ковёр', width: 2780, depth: 2300, height: 14, decor: true, passable: true },
  curtain: { name: 'Шторы', width: 1840, depth: 140, height: 2670, decor: true, passable: true },
  art: { name: 'Панно', width: 1100, depth: 42, height: 2060, decor: true, passable: true },
  pendant: {
    name: 'Подвесной светильник',
    width: 420,
    depth: 420,
    height: 2700,
    decor: true,
    passable: true,
    overhead: true,
  },
} satisfies Record<string, FurnitureSpec>

function place(
  id: string,
  kind: FurnitureKind,
  x: number,
  z: number,
  rotation = 0,
  options: Pick<FurnitureItem, 'color' | 'width' | 'depth'> = {},
): FurnitureItem {
  return { id, kind, x, z, rotation, ...options }
}

const blue = '#7292a9'
const rose = '#c38276'

export const initialFurniture: FurnitureItem[] = [
  // Детская мальчика
  place('boy-rug', 'rug', 1770, 1370, 0, { width: 1950, depth: 1450, color: '#adbfc2' }),
  place('boy-bed', 'bedSingle', 1740, 550, -90, { color: blue }),
  place('boy-side', 'nightstand', 420, 300, -90),
  place('boy-wardrobe', 'wardrobe', 3880, 800, 90, { width: 1510 }),
  place('boy-desk', 'desk', 845, 2510, 180, { color: blue }),
  place('boy-chair', 'chair', 855, 1890, -7, { color: blue }),
  place('boy-dresser', 'dresser', 2160, 2605, 180),
  place('boy-print', 'art', 1920, 24, 0, { color: blue }),
  place('boy-window', 'curtain', 80, 1365, -90),

  // Кухня-гостиная
  place('living-rug', 'rug', 1670, 4310),
  place('living-sofa', 'sofa', 1600, 4960, 180),
  place('living-ottoman', 'ottoman', 705, 4155, 180),
  place('living-coffee', 'coffeeTable', 1920, 3975, -7),
  place('living-tv', 'tvConsole', 1740, 3100),
  place('living-plant', 'plant', 3220, 3270),
  place('living-window', 'curtain', 80, 3830, -90, { width: 1810 }),
  place('dining-window', 'curtain', 80, 6200, -90, { width: 1690 }),
  place('dining-table', 'diningTable', 1590, 5900),
  place('dining-light', 'pendant', 1590, 5900),
  place('dining-print', 'art', 1720, 7045, 180, { width: 1370, color: '#ad6043' }),
  ...[1040, 1590, 2140].map((x, i) => place(`dining-chair-${i}`, 'diningChair', x, 6590, 180)),
  place('dining-west', 'diningChair', 485, 5900, -90),
  place('dining-east', 'diningChair', 2695, 5900, 90),
  place('kitchen', 'kitchen', 5650, 4985, 90),
  place('island', 'island', 4160, 4985, 90),
  ...[4460, 4985, 5510].map((z, i) => place(`stool-${i}`, 'stool', 3550, z, -90)),

  // Детская девочки
  place('girl-rug', 'rug', 1710, 8600, 0, { width: 1770, depth: 1450, color: '#ddbab0' }),
  place('girl-bed', 'bedSingle', 1290, 9570, -90, { color: rose }),
  place('girl-wardrobe', 'wardrobe', 3275, 9230, 90),
  place('girl-desk', 'desk', 450, 8175, -90, { color: rose }),
  place('girl-chair', 'chair', 1100, 8195, 82, { color: rose }),
  place('girl-dresser', 'dresser', 1900, 7360),
  place('girl-print', 'art', 1580, 10095, 180, { color: rose }),
  place('girl-window', 'curtain', 80, 8745, -90),

  // Спальня родителей и лоджия
  place('parent-rug', 'rug', 10030, 1450, 0, { width: 2410, depth: 1900, color: '#ccc1ab' }),
  place('parent-bed', 'bedDouble', 10000, 1135, 0, { color: '#879181' }),
  place('parent-left', 'nightstand', 8840, 255),
  place('parent-right', 'nightstand', 11160, 255),
  place('parent-wardrobe', 'wardrobe', 7380, 3090, 180),
  place('parent-tv', 'tvConsole', 9825, 3190, 180, { width: 1970 }),
  place('parent-plant', 'plant', 11230, 2980),
  place('parent-print', 'art', 10030, 24, 0, { width: 1270, color: '#778476' }),
  place('balcony-chair', 'armchair', 12680, 2670, 159),
  place('balcony-table', 'sideTable', 12440, 1930),
  place('balcony-plant', 'ficus', 12685, 375),

  // Хозяйственные помещения и прихожая
  place('wash-tower', 'laundry', 5580, 355),
  place('wash-storage', 'wardrobe', 4600, 755, -90, { width: 1390 }),
  place('small-shower', 'shower', 6925, 435),
  place('small-toilet', 'toilet', 7860, 350),
  place('small-vanity', 'vanity', 6720, 1210, -90, { width: 590 }),
  place('main-bath', 'bath', 5595, 9260, 90),
  place('main-toilet', 'toilet', 4100, 9770, 180),
  place('main-vanity', 'vanity', 4855, 9885, 180),
  place('hall-closet', 'wardrobe', 8030, 8520, 90, { width: 2640 }),
  place('hall-bench', 'entry', 6680, 8880, -90),
]

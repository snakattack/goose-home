# Goose Home — источники и лицензии

## Планировка и управление

Геометрию квартиры восстановили по [строительному чертежу](./plan_1.jpg). Площади, назначение помещений и расстановку мебели сверили с [планом квартиры](./plan_2.jpg). Оба изображения предоставил владелец проекта.

[«Малмыж» V2](https://snakattack.github.io/malmyzh-3d-demo/v2/) послужил ориентиром для режимов осмотра и управления. Код и материалы демонстрации в Goose Home не включены.

## Модели, текстуры и окружение

[Poly Haven](https://polyhaven.com/license) распространяет перечисленные ниже ресурсы на условиях [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). Ссылки ведут на страницы оригиналов.

### Модели

В [`public/models`](./public/models/) каждая модель упакована в единый GLB из исходного glTF, двоичного буфера и текстур 1K. Геометрия и изображения сохранены без изменений.

| Модель                                                             | Автор           | Файл                      |
| ------------------------------------------------------------------ | --------------- | ------------------------- |
| [Modern Arm Chair 01](https://polyhaven.com/a/modern_arm_chair_01) | Vibrant Nordic  | `modern_arm_chair_01.glb` |
| [Potted Plant 02](https://polyhaven.com/a/potted_plant_02)         | Rico Cilliers   | `potted_plant_02.glb`     |
| [Sofa 02](https://polyhaven.com/a/sofa_02)                         | Kirill Sannikov | `sofa_02.glb`             |

### Материалы поверхностей

Файлы лежат в [`public/textures`](./public/textures/). В названиях `diff` обозначает цвет, `nor_gl` — карту нормалей OpenGL, `arm` — совмещённую карту затенения, шероховатости и металличности.

- [Cotton Jersey](https://polyhaven.com/a/cotton_jersey) — colormass (съёмка), Rico Cilliers (обработка).
  - `cotton_jersey_diff_1k.jpg`
  - `cotton_jersey_nor_gl_1k.jpg`
- [Poly Wool Herringbone](https://polyhaven.com/a/poly_wool_herringbone) — colormass (съёмка), Rico Cilliers (обработка).
  - `poly_wool_herringbone_diff_1k.jpg`
  - `poly_wool_herringbone_nor_gl_1k.jpg`
- [Wool Boucle](https://polyhaven.com/a/wool_boucle) — colormass (съёмка), Rico Cilliers (обработка).
  - `wool_boucle_diff_1k.jpg`
  - `wool_boucle_nor_gl_1k.jpg`
- [Herringbone Parquet](https://polyhaven.com/a/herringbone_parquet) — Sergej Majboroda (съёмка), Jenelle van Heerden (обработка).
  - `herringbone_parquet_diff_1k.jpg`
  - `herringbone_parquet_diff_2k.jpg`
  - `herringbone_parquet_diff_4k.jpg`
  - `herringbone_parquet_nor_gl_1k.jpg`
  - `herringbone_parquet_arm_1k.jpg`
- [Interior Tiles](https://polyhaven.com/a/interior_tiles) — Charlotte Baglioni.
  - `interior_tiles_diff_1k.jpg`
  - `interior_tiles_nor_gl_1k.jpg`
- [Marble 01](https://polyhaven.com/a/marble_01) — Rob Tuytel.
  - `marble_01_diff_1k.jpg`
  - `marble_01_nor_gl_1k.jpg`
  - `marble_01_arm_1k.jpg`
- [White Oak Veneer](https://polyhaven.com/a/white_oak_veneer) — Jenelle van Heerden.
  - `white_oak_veneer_diff_1k.jpg`
  - `white_oak_veneer_nor_gl_1k.jpg`
  - `white_oak_veneer_arm_1k.jpg`
- [White Plaster 02](https://polyhaven.com/a/white_plaster_02) — Rob Tuytel.
  - `white_plaster_02_diff_1k.jpg`
  - `white_plaster_02_nor_gl_1k.jpg`

### Вид из окон и освещение

[Residential Garden](https://polyhaven.com/a/residential_garden) — панорама Greg Zaal. В `public/textures` находятся `residential_garden.jpg` (панорама 8K) и `residential_garden_1k.hdr` (HDRI для освещения). Отдельные фоновые фотографии Rico Cilliers из этого набора не используются.

## Библиотеки и шрифт

Тексты лицензий скопированы из установленных пакетов в [`public/licenses`](./public/licenses/). При сборке Vite переносит их в `dist/licenses`.

| Пакет                                                              | Версия  | Авторы                                                 | Лицензия                                                         |
| ------------------------------------------------------------------ | ------- | ------------------------------------------------------ | ---------------------------------------------------------------- |
| [`three`](https://github.com/mrdoob/three.js)                      | 0.182.0 | Авторы Three.js                                        | [MIT](./public/licenses/three.txt)                               |
| [`lucide`](https://github.com/lucide-icons/lucide)                 | 1.95.0  | Lucide Icons и участники проекта, Cole Bemis (Feather) | [ISC и MIT для значков из Feather](./public/licenses/lucide.txt) |
| [`@fontsource-variable/inter`](https://fontsource.org/fonts/inter) | 5.3.0   | The Inter Project Authors                              | [SIL Open Font License 1.1](./public/licenses/inter.txt)         |
